import { sha256 } from './digest.js'

export const PLUGIN_VERSION = '0.4.0'
// New profiles start empty. Older rule catalogs come only from saved state.
export const OFFICIAL_RULES_VERSION = '2.0.0'
export const OFFICIAL_BASE_TEMPLATES = Object.freeze([])

/** Materialize a fresh mutable official ruleset from simple templates. */
export function materializeOfficialRules(templates = OFFICIAL_BASE_TEMPLATES, at = 0) {
  return templates.map((template, index) => {
    const text = String(template.text ?? '')
    return {
      id: template.id,
      name: template.name,
      text,
      appliesTo: template.appliesTo ?? 'All relevant tasks',
      trigger: template.trigger ?? '',
      enabled: template.enabled !== false,
      priority: template.priority ?? 50,
      kind: template.kind === 'boundary' ? 'boundary' : 'ordinary',
      order: template.order ?? index,
      source: 'base',
      origin: 'official',
      createdAt: template.createdAt ?? at,
      updatedAt: template.updatedAt ?? at,
      ruleRevision: template.ruleRevision ?? 1,
      digest: template.digest ?? sha256(text),
    }
  })
}

export function defaultOfficialCatalog(version = OFFICIAL_RULES_VERSION, at = 0) {
  return [{ version, rules: materializeOfficialRules(OFFICIAL_BASE_TEMPLATES, at) }]
}

export function isOfficialTemplateUnmodified(rule) {
  const template = OFFICIAL_BASE_TEMPLATES.find(item => item.id === rule.id)
  return template !== undefined
    && rule.origin === 'official'
    && rule.text === template.text
    && rule.name === template.name
    && rule.digest === sha256(template.text)
}
