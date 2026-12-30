// Cordis entry point. The 0.3 SDK and UI fixtures stay outside the active plugin.
export { createModel } from './product/model.js'
export { PLUGIN_VERSION } from './rules/defaults.js'
export const name = 'dsh-prompt-rules'
export const inject = ['storageDomain', 'systemPrompt', 'agentPresets', 'agents']

export async function apply(ctx) {
  const host = await import('./host/plugin.js')
  return host.apply(ctx)
}
