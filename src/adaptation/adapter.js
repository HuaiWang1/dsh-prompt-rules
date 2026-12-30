/**
 * Per-Agent prompt adapter over public DSH services.
 *
 * The adapter never edits native sections, tools, model controls or session
 * events. It verifies the live Agent's preset binding and the preset's actual
 * native assembly, then registers the configured plugin-owned sections on
 * that Agent's own context. All registration disposers are retained.
 */
import { composePrompt, PROMPT_SECTION_DEFINITIONS } from '../prompt/compose.js'
import { classifyPresetSections, ELIGIBILITY_REASONS } from './eligibility.js'

export const ADAPTER_STATUS = Object.freeze({
  ATTACHED: 'attached',
  SKIPPED: 'skipped',
  DISABLED: 'disabled',
  ERROR: 'error',
  CLOSED: 'closed',
})

export const ADAPTER_REASONS = Object.freeze({
  ELIGIBLE: ELIGIBILITY_REASONS.ELIGIBLE,
  COMPLETE: ELIGIBILITY_REASONS.COMPLETE,
  MISSING_PERSONA: ELIGIBILITY_REASONS.MISSING_PERSONA,
  MISSING_PERSONA_PROVIDER: ELIGIBILITY_REASONS.MISSING_PERSONA_PROVIDER,
  SECTION_COLLISION: ELIGIBILITY_REASONS.SECTION_COLLISION,
  INVALID_ASSEMBLY: ELIGIBILITY_REASONS.INVALID_ASSEMBLY,
  PLUGIN_DISABLED: 'plugin-disabled',
  EMPTY: 'no-active-rules',
  COMPOSE_FAILED: 'composition-failed',
  PRESET_UNBOUND: 'preset-unbound',
  PRESET_BINDING_UNVERIFIED: 'preset-binding-unverified',
  PRESET_PREVIEW_FAILED: 'preset-preview-failed',
  REGISTRATION_FAILED: 'registration-failed',
  AGENT_NOT_LIVE: 'agent-not-live',
  PLUGIN_UNLOADED: 'plugin-unloaded',
  AGENT_DISPOSED: 'agent-disposed',
  PRESET_CHANGE_PENDING: 'preset-change-pending',
})

function messageOf(error) {
  // Provider errors may contain private instructions, paths and session data.
  return error instanceof TypeError ? 'TypeError' : 'Host operation failed'
}

function cloneAssessment(value) {
  if (value === null || value === undefined) return null
  return {
    eligible: value.eligible,
    reason: value.reason,
    hasComplete: value.hasComplete,
    completeSections: [...value.completeSections],
    personaSections: [...value.personaSections],
    collidingSections: [...value.collidingSections],
    personaProviderVerified: value.personaProviderVerified === true,
  }
}

export class PromptRulesAdapter {
  /**
   * @param {object} deps
   * @param {object} deps.systemPrompt root SystemPrompt service used for preview-only assembly
   * @param {object} deps.agentPresets AgentPresetRegistry service
   * @param {object} deps.agents AgentRegistry service
   * @param {object} deps.repository RuleRepository
   * @param {{warn?: Function}=} deps.logger optional logger; never receives rule text
   * @param {() => number}= deps.now
   */
  constructor({ systemPrompt, agentPresets, agents, repository, logger, now = Date.now, rulesEngine }) {
    this.rulesEngine = rulesEngine
    this.definitions = rulesEngine?.definitions ?? PROMPT_SECTION_DEFINITIONS
    if (typeof systemPrompt?.assemble !== 'function') throw new TypeError('PromptRulesAdapter requires systemPrompt.assemble')
    if (typeof agentPresets?.acquireScope !== 'function') throw new TypeError('PromptRulesAdapter requires agentPresets.acquireScope')
    if (typeof agents?.list !== 'function') throw new TypeError('PromptRulesAdapter requires agents.list')
    if (typeof repository?.onChange !== 'function') throw new TypeError('PromptRulesAdapter requires repository.onChange')
    this.systemPrompt = systemPrompt
    this.agentPresets = agentPresets
    this.agents = agents
    this.repository = repository
    this.logger = logger
    this.now = now
    this._records = new Map()
    this._state = null
    this._texts = new Map()
    this._compositionDigest = null
    this._composeError = null
    this._unsubscribe = null
    this._started = false
    this._closed = false
  }

  /** Subscribe to committed rule state and reconcile already-live Agents. */
  async start() {
    if (this._closed) return this
    if (this._started) return this
    this._started = true
    if (typeof this.repository.init === 'function') await this.repository.init()
    if (this._closed) return this
    const subscribe = this.repository.onCurrentChange ?? this.repository.onChange
    this._unsubscribe = subscribe.call(this.repository, state => this._onStateChange(state))
    this._onStateChange(this.repository.getCurrent?.() ?? this.repository.getState())
    for (const agent of this.agents.list()) {
      if (this._closed) break
      await this.refreshAgent(agent)
    }
    return this
  }

  _buildTexts(state) {
    this._state = { revision: state.revision, base: state.base?.revision, custom: state.custom?.revision }
    this._composeError = null
    try {
      const composition = this.rulesEngine ? this.rulesEngine.update(state) : composePrompt(state)
      this._texts = new Map(composition.sections.map(section => [section.name, section.text]))
      this._compositionDigest = composition.compositionDigest ?? null
    } catch (error) {
      this._texts = new Map()
      this._compositionDigest = null
      this._composeError = messageOf(error)
      this._warn('compose failed while refreshing prompt text', error)
    }
  }

  _onStateChange(state) {
    if (this._closed) return
    const previous = this._compositionDigest
    this._buildTexts(state)
    if (previous !== null && this._compositionDigest === previous) {
      for (const record of this._records.values()) record.stateRevision = state.revision
      return
    }
    for (const record of [...this._records.values()]) this._enqueueReconcile(record)
  }

  _warn(message, error) {
    try {
      this.logger?.warn?.(`dsh-prompt-rules: ${message}: ${messageOf(error)}`)
    } catch { /* logging must not affect Agent lifecycle */ }
  }

  _recordFor(agent) {
    let record = this._records.get(agent)
    if (record === undefined) {
      record = {
        agent,
        id: agent.id ?? agent.session?.id ?? null,
        status: ADAPTER_STATUS.SKIPPED,
        reason: null,
        presetId: null,
        bindingVerified: false,
        assessment: null,
        compositionModules: [],
        sectionNames: [],
        disposers: [],
        registration: null,
        selected: null,
        epoch: 0,
        tail: Promise.resolve(),
        queued: false,
        stateRevision: null,
        compositionDigest: null,
        attachedAt: null,
        error: null,
      }
      this._records.set(agent, record)
    }
    return record
  }

  _isLive(agent) {
    try {
      const live = this.agents.list()
      return Array.isArray(live) && live.includes(agent)
    } catch {
      return false
    }
  }

  _retire(record, reason) {
    if (this._records.get(record.agent) !== record) return
    this._records.delete(record.agent)
    record.epoch++
    record.status = ADAPTER_STATUS.CLOSED
    record.reason = reason
    this._disposeSections(record)
  }

  _isCurrent(record, epoch) {
    if (this._closed || this._records.get(record.agent) !== record || record.epoch !== epoch) return false
    if (this._isLive(record.agent)) return true
    this._retire(record, ADAPTER_REASONS.AGENT_NOT_LIVE)
    return false
  }

  _uniqueRevision(id) {
    const generations = this.agentPresets.inspectCompositions()
    return Array.isArray(generations) && generations.filter(item => item?.id === id).length === 1
  }

  _disposeSections(record) {
    record.registration = null
    record.attachedAt = null
    const disposers = record.disposers
    record.disposers = []
    record.sectionNames = []
    for (let index = disposers.length - 1; index >= 0; index -= 1) {
      try { disposers[index]() } catch { /* disposal is best effort and idempotent */ }
    }
  }

  _registerSections(record) {
    const target = record.agent?.ctx?.systemPrompt
    if (target === undefined || typeof target.section !== 'function') {
      throw new Error('the Agent context has no public systemPrompt.section registry')
    }
    const registration = Symbol()
    const disposers = []
    try {
      for (const definition of this.definitions) {
        const dispose = target.section({
          name: definition.name,
          order: definition.order,
          interpolate: false,
          text: () => this._textFor(record, registration, definition.name),
        })
        if (typeof dispose !== 'function') throw new TypeError('systemPrompt.section() did not return a disposer')
        disposers.push(dispose)
      }
    } catch (error) {
      for (let index = disposers.length - 1; index >= 0; index -= 1) {
        try { disposers[index]() } catch { /* rollback of a partial registration */ }
      }
      throw error
    }
    record.registration = registration
    record.disposers = disposers
    record.sectionNames = this.definitions.map(section => section.name)
  }

  _textFor(record, registration, name) {
    if (this._closed || record.registration !== registration) return ''
    try {
      if (this.agentPresets.composedPreset(record.agent.ctx) !== record.presetId) return ''
    } catch { return '' }
    if (record.status !== ADAPTER_STATUS.ATTACHED) return ''
    if (this.rulesEngine) {
      try { return this.rulesEngine.render(record) }
      catch { this.rulesEngine.problem('composition'); return '' }
    }
    return this._texts.get(name) ?? ''
  }

  _setSkipped(record, reason, extra = {}) {
    this._disposeSections(record)
    record.status = ADAPTER_STATUS.SKIPPED
    record.reason = reason
    record.error = extra.error ?? null
    if (record.error) this.rulesEngine?.problem('inspection')
    if (Object.hasOwn(extra, 'assessment')) record.assessment = extra.assessment
  }

  _suspendEmpty(record) {
    this._disposeSections(record)
    record.status = this._composeError ? ADAPTER_STATUS.ERROR : ADAPTER_STATUS.DISABLED
    record.reason = this._composeError ? ADAPTER_REASONS.COMPOSE_FAILED : ADAPTER_REASONS.EMPTY
    record.error = this._composeError
    record.bindingVerified = false
    record.compositionModules = []
    record.assessment = null
    record.compositionDigest = this._compositionDigest
    record.stateRevision = this._state?.revision ?? null
    let id
    try { id = this.agentPresets.composedPreset?.(record.agent.ctx) } catch {}
    record.presetId = typeof id === 'string' && id ? id : null
  }

  _enqueueReconcile(record) {
    // Keep at most one waiting job behind a running inspection. Every new
    // request invalidates the in-flight decision, even when the id is reused.
    record.epoch++
    // With no content there is nothing to register, even transiently. Invalidate
    // a pending inspection before it can attach its now-obsolete callbacks.
    if (this._texts.size === 0) {
      this._suspendEmpty(record)
      return record.tail
    }
    if (record.queued) return record.tail
    record.queued = true
    record.tail = record.tail.then(async () => {
      record.queued = false
      const epoch = record.epoch
      try { await this._reconcile(record, epoch) }
      catch (error) {
        if (!this._isCurrent(record, epoch)) return
        record.bindingVerified = false
        this._setSkipped(record, ADAPTER_REASONS.PRESET_BINDING_UNVERIFIED,
          { error: messageOf(error), assessment: null })
        this._warn('preset inspection failed', error)
      }
    })
    return record.tail
  }

  /** Re-check a live Agent, for example after a preset selection or plugin start. */
  async refreshAgent(agent) {
    if (this._closed) return
    if (!this._isLive(agent)) return this.forgetAgent(agent, ADAPTER_REASONS.AGENT_NOT_LIVE)
    await this._enqueueReconcile(this._recordFor(agent))
  }

  /**
   * Suspend old prompt text immediately when the live Agent moves to another
   * registered preset id, then verify the new binding and structure.
   */
  async handlePresetSelected(agent, agentPreset) {
    if (this._closed) return
    if (!this._isLive(agent)) return this.forgetAgent(agent, ADAPTER_REASONS.AGENT_NOT_LIVE)
    const record = this._recordFor(agent)
    record.selected = typeof agentPreset === 'string' && agentPreset ? agentPreset : null
    // DSH can emit a selection when a definition is replaced under the same id.
    // Invalidate callbacks synchronously, before the next async turn can run.
    this._disposeSections(record)
    record.status = ADAPTER_STATUS.SKIPPED
    record.bindingVerified = false
    record.compositionModules = []
    record.reason = ADAPTER_REASONS.PRESET_CHANGE_PENDING
    record.assessment = null
    await this._enqueueReconcile(record)
  }

  /** Re-run runtime gating for every currently live Agent, without registering a new Agent. */
  async recheckAll() {
    if (this._closed) return this.status()
    const live = new Set(this.agents.list())
    for (const record of this._records.values()) {
      if (!live.has(record.agent)) this._retire(record, ADAPTER_REASONS.AGENT_NOT_LIVE)
    }
    for (const agent of live) {
      if (this._closed) break
      await this.refreshAgent(agent)
    }
    return this.status()
  }

  /**
   * Static structure precheck for a registered preset. This is not a live
   * Agent binding and is never reported as verified/injected on its own.
   * The returned assembly is for the Host's ephemeral preview and must not be
   * sent to Clients wholesale.
   */
  async declarationSnapshot(rows) {
    const declaredRows = rows ?? await this.agentPresets.list()
    let inventory = null
    if (typeof this.agentPresets.compositionInventory === 'function') {
      try { inventory = await this.agentPresets.compositionInventory() } catch { /* fail closed */ }
    }
    return { declarations: new Map(declaredRows.map(row => [row.id, row])),
      entries: new Map(Array.isArray(inventory) ? inventory.map(row => [row.id, row]) : []) }
  }

  async inspectDeclaredPreset(presetId, snapshot) {
    if (typeof presetId !== 'string' || presetId.length === 0) throw new TypeError('presetId must be a non-empty string')
    const source = snapshot ?? await this.declarationSnapshot()
    const declared = source.declarations.get(presetId)
    if (declared === undefined) {
      const error = new Error(`Preset "${presetId}" is not declared`)
      error.code = 'PROMPT_RULES_PRESET_NOT_FOUND'
      throw error
    }
    const entry = source.entries.get(presetId)
    const broken = declared.broken ?? entry?.broken ?? null
    const activeModules = Array.isArray(entry?.rows)
      ? entry.rows.filter(row => row?.enabled === true && typeof row.moduleName === 'string').map(row => row.moduleName)
      : []
    let lease = null
    let assembly
    try {
      lease = await this.agentPresets.acquireScope(presetId)
      assembly = await this.systemPrompt.assemble({ scope: lease.key })
    } catch (error) {
      return {
        presetId,
        declared: { id: declared.id, name: declared.name ?? declared.id, order: declared.order ?? null },
        broken: messageOf(error),
        activeModules,
        assessment: {
          eligible: false,
          reason: ADAPTER_REASONS.PRESET_PREVIEW_FAILED,
          hasComplete: false,
          completeSections: [],
          personaSections: [],
          collidingSections: [],
          personaProviderVerified: false,
        },
        assembly: null,
      }
    } finally {
      await this._releaseLease(lease)
    }
    let assessment = classifyPresetSections(assembly, { activeModules })
    if (this.rulesEngine) assessment = this.rulesEngine.check(assessment, presetId, assembly)
    if (broken !== null && typeof broken === 'string' && broken.length > 0) {
      assessment = {
        ...assessment,
        eligible: false,
        reason: ADAPTER_REASONS.INVALID_ASSEMBLY,
        error: broken,
      }
    }
    return {
      presetId,
      declared: { id: declared.id, name: declared.name ?? declared.id, order: declared.order ?? null },
      broken,
      activeModules,
      assessment: cloneAssessment(assessment),
      assembly,
    }
  }

  /** Drop one Agent record and its exact registrations. */
  async forgetAgent(agent, reason = ADAPTER_REASONS.AGENT_DISPOSED) {
    const record = this._records.get(agent)
    if (record === undefined) return
    this._retire(record, reason)
    await record.tail
  }

  async _releaseLease(lease) {
    if (lease === null || lease === undefined) return
    try {
      if (typeof lease[Symbol.asyncDispose] === 'function') await lease[Symbol.asyncDispose]()
      else if (typeof lease.dispose === 'function') await lease.dispose()
    } catch { /* a preview lease release must not change the decision or Agent lifecycle */ }
  }

  async _reconcile(record, epoch) {
    if (this._closed) {
      this._disposeSections(record)
      record.status = ADAPTER_STATUS.CLOSED
      record.reason = ADAPTER_REASONS.PLUGIN_UNLOADED
      return
    }
    if (!this._isCurrent(record, epoch)) return

    if (this._texts.size === 0) {
      this._suspendEmpty(record)
      return
    }
    record.stateRevision = this._state.revision
    record.compositionDigest = this._compositionDigest
    record.error = null

    record.compositionModules = []
    let presetId
    try {
      presetId = this.agentPresets.composedPreset?.(record.agent.ctx)
    } catch (error) {
      record.presetId = null
      record.bindingVerified = false
      this._setSkipped(record, ADAPTER_REASONS.PRESET_BINDING_UNVERIFIED, { error: messageOf(error), assessment: null })
      return
    }
    if (record.presetId !== presetId) this._disposeSections(record)
    record.presetId = typeof presetId === 'string' && presetId ? presetId : null
    if (record.selected && record.selected !== record.presetId) {
      record.bindingVerified = false
      this._setSkipped(record, ADAPTER_REASONS.PRESET_CHANGE_PENDING, { assessment: null })
      return
    }
    record.selected = null
    if (record.presetId === null) {
      record.bindingVerified = false
      this._setSkipped(record, ADAPTER_REASONS.PRESET_UNBOUND, { assessment: null })
      return
    }

    if (typeof this.agentPresets.inspectCompositions !== 'function') {
      record.bindingVerified = false
      this._setSkipped(record, ADAPTER_REASONS.PRESET_BINDING_UNVERIFIED, { assessment: null })
      return
    }
    let inspection
    try {
      inspection = this.agentPresets.inspectCompositions(record.agent.ctx)
    } catch (error) {
      record.bindingVerified = false
      this._setSkipped(record, ADAPTER_REASONS.PRESET_BINDING_UNVERIFIED, { error: messageOf(error), assessment: null })
      return
    }
    const exact = Array.isArray(inspection) ? inspection.find(item => item?.id === record.presetId) : undefined
    if (exact === undefined || inspection.length !== 1) {
      record.bindingVerified = false
      this._setSkipped(record, ADAPTER_REASONS.PRESET_BINDING_UNVERIFIED, { assessment: null })
      return
    }
    const moduleSnapshot = JSON.stringify(exact.modules)
    record.bindingVerified = true

    let lease = null
    let assembly
    try {
      lease = await this.agentPresets.acquireScope(record.presetId)
      if (!this._isCurrent(record, epoch)) return
      // During the lease, both the live and preview revisions are retained.
      // A shared id alone does not prove they are the same revision.
      if (!this._uniqueRevision(presetId)) {
        record.bindingVerified = false
        this._setSkipped(record, ADAPTER_REASONS.PRESET_BINDING_UNVERIFIED, { assessment: null })
        return
      }
      assembly = await this.systemPrompt.assemble({ scope: lease.key })
      if (!this._isCurrent(record, epoch)) return
      if (!this._uniqueRevision(presetId)) {
        record.bindingVerified = false
        this._setSkipped(record, ADAPTER_REASONS.PRESET_BINDING_UNVERIFIED, { assessment: null })
        return
      }
    } catch (error) {
      if (this._isCurrent(record, epoch)) {
        this._setSkipped(record, ADAPTER_REASONS.PRESET_PREVIEW_FAILED, { error: messageOf(error), assessment: null })
        this._warn(`preset preview failed for ${record.presetId}`, error)
      }
      return
    } finally {
      await this._releaseLease(lease)
    }
    if (!this._isCurrent(record, epoch)) return

    // Re-read after the last await, including async disposal of the preview.
    let matches = false
    try {
      const current = this.agentPresets.inspectCompositions(record.agent.ctx)
      matches = this.agentPresets.composedPreset(record.agent.ctx) === presetId
        && Array.isArray(current) && current.length === 1 && current[0]?.id === presetId
        && JSON.stringify(current[0].modules) === moduleSnapshot && this._uniqueRevision(presetId)
    } catch { /* fail closed */ }
    if (!matches) {
      record.bindingVerified = false
      this._setSkipped(record, ADAPTER_REASONS.PRESET_BINDING_UNVERIFIED, { assessment: null })
      return
    }
    const modules = Array.isArray(exact.modules)
      ? JSON.parse(moduleSnapshot).map(module => module?.moduleName).filter(name => typeof name === 'string')
      : []
    record.compositionModules = modules
    let assessment = classifyPresetSections(assembly, { activeModules: modules })
    if (this.rulesEngine) assessment = this.rulesEngine.check(assessment, presetId, assembly)
    record.assessment = cloneAssessment(assessment)
    record.compositionDigest = this._compositionDigest
    if (!assessment.eligible) {
      this._setSkipped(record, assessment.reason, { assessment })
      return
    }

    try {
      if (record.sectionNames.length === 0) {
        this._registerSections(record)
        record.attachedAt = this.now()
      }
      record.status = ADAPTER_STATUS.ATTACHED
      record.reason = assessment.reason
      record.error = null
      record.stateRevision = this._state.revision
      record.compositionDigest = this._compositionDigest
    } catch (error) {
      this._disposeSections(record)
      record.status = ADAPTER_STATUS.ERROR
      record.reason = ADAPTER_REASONS.REGISTRATION_FAILED
      this.rulesEngine?.problem('inspection')
      record.error = messageOf(error)
      this._warn(`section registration failed for ${record.presetId}`, error)
    }
  }

  /** Remove all plugin registrations and stop observing state. */
  async close() {
    if (this._closed) return this
    this._closed = true
    try { this._unsubscribe?.() } catch { /* ignore */ }
    this._unsubscribe = null
    const records = [...this._records.values()]
    this._records.clear()
    for (const record of records) {
      record.epoch += 1
      this._disposeSections(record)
      record.status = ADAPTER_STATUS.CLOSED
      record.reason = ADAPTER_REASONS.PLUGIN_UNLOADED
    }
    await Promise.allSettled(records.map(record => record.tail))
    this._texts = new Map()
    this._state = null
    this._compositionDigest = null
    return this
  }

  /** Read-only runtime snapshot for tests and the Host API; no rule bodies or prompts. */
  status() {
    return {
      schema: 'dsh-prompt-rules.stageC.adapter-status.v1',
      started: this._started,
      closed: this._closed,
      // Effective state: this adapter exists only while the DSH plugin is
      // loaded; legacy state.enabled no longer gates registration.
      enabled: this._started && !this._closed,
      stateRevision: this._state?.revision ?? null,
      compositionDigest: this._compositionDigest,
      composeError: this._composeError,
      activeSectionCount: this._texts.size,
      sectionDefinitions: this.definitions.map(section => ({
        name: section.name, order: section.order, interpolate: false,
      })),
      agents: [...this._records.values()].map(record => ({
        id: record.id,
        presetId: record.presetId,
        bindingVerified: record.bindingVerified,
        status: record.status,
        reason: record.reason,
        attachedSections: [...record.sectionNames],
        assessment: cloneAssessment(record.assessment),
        compositionModules: [...record.compositionModules],
        stateRevision: record.stateRevision,
        compositionDigest: record.compositionDigest,
        attachedAt: record.attachedAt,
        error: record.error,
      })),
    }
  }
}
