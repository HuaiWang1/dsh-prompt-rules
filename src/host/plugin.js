import { Library } from '../product/library.js'
import { DshDomainStore, rulesStateDomainSpec } from '../storage/dsh-domain.js'
import { DshDiagDomainStore, rulesDiagDomainSpec } from '../storage/diag-domain.js'
import { PromptRulesAdapter } from '../adaptation/adapter.js'
import { createPromptRulesHttpHandler, PROMPT_RULES_API_PATH } from './http.js'

export const name = 'dsh-prompt-rules'
export const inject = ['storageDomain', 'systemPrompt', 'agentPresets', 'agents']

function messageOf(error) {
  return typeof error?.code === 'string' && /^PROMPT_RULES_[A-Z_]+$/.test(error.code) ? error.code : 'Host operation failed'
}

export function apply(ctx) {
  const lifecycle = new AbortController()
  let openedAdapter = null
  ctx.effect(() => async () => {
    lifecycle.abort('dsh-prompt-rules unloaded')
    const current = openedAdapter
    if (current !== null) {
      try { await current.close() } catch { /* close is best-effort during unload */ }
    }
    try {
      const opened = await ready
      await opened.adapter.close()
      await Promise.allSettled([opened.repository.close(), opened.diagnostics.close()])
    } catch { /* startup failure already reported through ready */ }
  }, 'dsh-prompt-rules storage lifecycle')

  const ready = (async () => {
    const store = new DshDomainStore(await ctx.storageDomain.open(rulesStateDomainSpec))
    let repository = null
    let adapter = null
    let diagnostics = null
    try {
      if (lifecycle.signal.aborted) throw new Error('dsh-prompt-rules unloaded before storage opened')
      try {
        diagnostics = new DshDiagDomainStore(await ctx.storageDomain.open(rulesDiagDomainSpec))
      } catch { ctx.logger?.warn?.('dsh-prompt-rules: diagnostics unavailable') }
      repository = new Library(store, diagnostics, ctx)
      diagnostics ??= { async close() {} }
      await repository.init()
      const manager = repository
      if (lifecycle.signal.aborted) throw new Error('dsh-prompt-rules unloaded before prompt adapter started')
      adapter = new PromptRulesAdapter({
        systemPrompt: ctx.systemPrompt,
        agentPresets: ctx.agentPresets,
        agents: ctx.agents,
        repository, rulesEngine: repository,
        logger: ctx.logger,
      })
      repository.adapter = adapter
      openedAdapter = adapter
      await adapter.start()
      if (lifecycle.signal.aborted) throw new Error('dsh-prompt-rules unloaded while prompt adapter started')
      const hostApi = repository
      return { store, repository, manager, adapter, diagnostics, hostApi }
    } catch (error) {
      const closers = []
      if (adapter !== null) closers.push(() => adapter.close())
      if (diagnostics !== null) closers.push(() => diagnostics.close())
      if (repository !== null) closers.push(() => repository.close())
      else closers.push(() => store.close())
      for (const close of closers) {
        try { await close() } catch { /* preserve the startup error */ }
      }
      openedAdapter = null
      throw error
    }
  })()

  const adapterReady = ready.then(opened => opened.adapter)
  void adapterReady.catch(() => { /* the ready rejection is logged below */ })

  // Optional Web settings bridge. Profiles without webServer (SDK etc.) keep
  // exactly the same prompt adapter and no HTTP route is registered.
  ctx.inject(['webServer'], webCtx => {
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'exact',
      path: PROMPT_RULES_API_PATH,
      auth: 'required',
      handler: createPromptRulesHttpHandler({
        dispatch: async (action, args) => {
          const opened = await ready
          return opened.hostApi.dispatch(action, args)
        },
      }),
    }), 'dsh-prompt-rules settings HTTP API')
  })

  // Listen synchronously, before startup awaits can miss a newly created Agent.
  // A plugin failure must degrade closed without failing native Agent creation.
  ctx.on('agent/created', async ({ agent }) => {
    try {
      const adapter = await adapterReady
      await adapter.refreshAgent(agent)
    } catch (error) {
      ctx.logger?.warn?.(`dsh-prompt-rules: Agent creation prompt gate failed closed: ${messageOf(error)}`)
    }
  })

  ctx.on('agent/disposed', ({ agent }) => {
    const adapter = openedAdapter
    if (adapter === null) return
    void adapter.forgetAgent(agent).catch(error => {
      ctx.logger?.warn?.(`dsh-prompt-rules: Agent prompt cleanup failed: ${messageOf(error)}`)
    })
  })

  ctx.on('agent-preset/selected', (sessionId, agentPreset) => {
    const adapter = openedAdapter
    if (adapter === null) return
    const agent = ctx.agents.get(sessionId)
    if (agent === undefined) return
    // A real selection re-check is asynchronous. Stop the old gate before it
    // starts when the id changed, so an allow -> deny switch cannot leak text
    // into an immediate turn while verification is pending.
    void adapter.handlePresetSelected(agent, agentPreset).catch(error => {
      ctx.logger?.warn?.(`dsh-prompt-rules: preset recheck failed closed: ${messageOf(error)}`)
    })
  })

  const api = {
    stage: 'workspace-rules',
    promptRegistration: 'per-agent-verified-noncomplete',
    ready,
    async snapshot() {
      const { repository } = await ready
      return repository.getState()
    },
    async manager() {
      const { manager } = await ready
      return manager
    },
    async adapterStatus() {
      const { adapter } = await ready
      return adapter.status()
    },
    async hostApi() {
      const { hostApi } = await ready
      return hostApi
    },
    async close() {
      const { repository, adapter, diagnostics } = await ready
      let firstError = null
      for (const close of [() => adapter.close(), () => repository.close(), () => diagnostics.close()]) {
        try { await close() } catch (error) { if (firstError === null) firstError = error }
      }
      if (firstError !== null) throw firstError
    },
  }
  // Keep a rejected promise from becoming an unhandled rejection; consumers see it via api.ready.
  void ready.catch(error => {
    ctx.logger?.warn?.(`dsh-prompt-rules initialization failed: ${messageOf(error)}`)
  })
  ctx.provide('dshPromptRules', api)
}
