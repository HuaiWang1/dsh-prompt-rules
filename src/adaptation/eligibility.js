/**
 * Pure structural gate for a preset's already-assembled native prompt.
 * The preset id is reporting metadata only; eligibility is never inferred
 * from a friendly name, a parent agent, or a hand-maintained allowlist.
 */
import { PROMPT_SECTION_DEFINITIONS } from '../prompt/compose.js'

export const PLUGIN_SECTION_NAMES = Object.freeze(PROMPT_SECTION_DEFINITIONS.map(section => section.name))
export const PERSONA_MODULE = '@deepseek-ai/dsh-persona'
export const PERSONA_SECTION_NAMES = Object.freeze([
  'deployment:persona-prefix',
  'deployment:persona-suffix',
])

export const ELIGIBILITY_REASONS = Object.freeze({
  ELIGIBLE: 'eligible-noncomplete-persona',
  COMPLETE: 'complete-preset',
  MISSING_PERSONA: 'missing-persona',
  MISSING_PERSONA_PROVIDER: 'missing-persona-provider',
  SECTION_COLLISION: 'section-name-collision',
  INVALID_ASSEMBLY: 'invalid-assembly',
})

function names(list) {
  return list.map(section => typeof section?.name === 'string' ? section.name : '(invalid-name)')
}

/**
 * @param {{sections?: Array<{name?: string,text?: string,complete?: boolean,retire?: boolean}>}} assembly
 * @param {{activeModules?: string[]}} [evidence] active modules of the exact retained preset revision
 * @returns {{
 *   eligible: boolean, reason: string, hasComplete: boolean,
 *   completeSections: string[], personaSections: string[], collidingSections: string[],
 *   personaProviderVerified: boolean
 * }}
 */
export function classifyPresetSections(assembly, { activeModules = [] } = {}) {
  const active = Array.isArray(activeModules) ? activeModules : []
  const sections = assembly !== null && typeof assembly === 'object' ? assembly.sections : undefined
  const seen = new Set()
  const invalid = section => {
    if (seen.has(section?.name)) return true
    seen.add(section?.name)
    return (
      !section || typeof section !== 'object' || Array.isArray(section)
      || typeof section.name !== 'string' || !section.name.trim()
      || typeof section.text !== 'string'
      || ['complete', 'retire', 'interpolate'].some(key => section[key] !== undefined && typeof section[key] !== 'boolean')
      || (section.order !== undefined && !Number.isFinite(section.order)))
  }
  // for-of visits sparse slots too, unlike Array.some.
  let valid = Array.isArray(sections) && !Array.isArray(assembly)
  if (valid) for (const section of sections) {
    if (invalid(section)) { valid = false; break }
  }
  if (!valid) {
    return {
      eligible: false,
      reason: ELIGIBILITY_REASONS.INVALID_ASSEMBLY,
      hasComplete: false,
      completeSections: [],
      personaSections: [],
      collidingSections: [],
      personaProviderVerified: false,
    }
  }

  const complete = sections.filter(section => section.complete === true)
  const collisions = sections.filter(section => PLUGIN_SECTION_NAMES.includes(section.name))
  const persona = sections.filter(section =>
    !section.retire
    && PERSONA_SECTION_NAMES.includes(section.name)
    && typeof section.text === 'string'
    && section.text.trim().length > 0)
  const personaProviderVerified = active.includes(PERSONA_MODULE)

  const common = {
    hasComplete: complete.length > 0,
    completeSections: names(complete),
    personaSections: names(persona),
    collidingSections: names(collisions),
    personaProviderVerified,
  }
  if (complete.length > 0) return { eligible: false, reason: ELIGIBILITY_REASONS.COMPLETE, ...common }
  if (collisions.length > 0) return { eligible: false, reason: ELIGIBILITY_REASONS.SECTION_COLLISION, ...common }
  // DSH sorts by order globally. A native tail must never follow a plugin section.
  if (sections.some(section => !section.retire && section.order >= PROMPT_SECTION_DEFINITIONS[0].order)) {
    return { eligible: false, reason: ELIGIBILITY_REASONS.INVALID_ASSEMBLY, ...common }
  }
  if (!personaProviderVerified) return { eligible: false, reason: ELIGIBILITY_REASONS.MISSING_PERSONA_PROVIDER, ...common }
  if (persona.length === 0) return { eligible: false, reason: ELIGIBILITY_REASONS.MISSING_PERSONA, ...common }
  return { eligible: true, reason: ELIGIBILITY_REASONS.ELIGIBLE, ...common }
}
