/**
 * Pure prompt composition. Input is only the plugin's own saved state.
 * Native system text/sections are never accepted here and never rewritten.
 * Sections are designed to be appended as independent DSH prompt sections
 * with interpolate:false; order keeps boundary -> custom -> base.
 */
import { digestJson, sha256 } from '../rules/digest.js'
import { PLUGIN_VERSION } from '../rules/defaults.js'

export const PROMPT_SECTION_DEFINITIONS = Object.freeze([
  Object.freeze({ key: 'boundary', name: 'prompt-rules:boundary', order: 20000, title: 'DSH Prompt Rules boundary' }),
  Object.freeze({ key: 'custom', name: 'prompt-rules:custom', order: 20100, title: 'DSH Prompt Rules user custom' }),
  Object.freeze({ key: 'base', name: 'prompt-rules:base', order: 20200, title: 'DSH Prompt Rules base' }),
])

const APPLICABILITY_LINE = 'These plugin rules apply only when relevant to the current task.'

function ordered(rules) {
  return [...rules].sort((a, b) => b.priority - a.priority
    || a.order - b.order
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

function renderRuleBlock(rule) {
  const lines = [`### ${rule.name}`]
  if (rule.appliesTo.trim() !== '') lines.push(`Applies to: ${rule.appliesTo}`)
  if (rule.trigger.trim() !== '') lines.push(`When to use: ${rule.trigger}`)
  lines.push(rule.text)
  return lines.join('\n')
}

/**
 * @param state validated dsh-prompt-rules state
 * @returns {{enabled:boolean, sections:Array<{name:string,order:number,interpolate:false,text:string}>,
 *   rules:Array<object>, deduped:string[], text:string, stateRevision:number, pluginVersion:string}}
 */
export function composePrompt(state) {
  // Loading the plugin is now the only global switch (DSH Plugin Manager).
  // The legacy state.enabled value is kept for storage/API compatibility and
  // is intentionally not consulted here.
  const all = [...state.base.rules, ...state.custom.rules]
  const groups = {
    boundary: ordered(all.filter(rule => rule.enabled && rule.kind === 'boundary')),
    custom: ordered(all.filter(rule => rule.enabled && rule.kind !== 'boundary' && rule.source === 'custom')),
    base: ordered(all.filter(rule => rule.enabled && rule.kind !== 'boundary' && rule.source === 'base')),
  }
  const seenBlocks = new Set()
  const includedRules = []
  const deduped = []
  const sections = []
  for (const definition of PROMPT_SECTION_DEFINITIONS) {
    const blocks = []
    for (const rule of groups[definition.key]) {
      const block = renderRuleBlock(rule)
      if (seenBlocks.has(block)) {
        deduped.push(rule.id)
        continue
      }
      seenBlocks.add(block)
      blocks.push(block)
      includedRules.push({
        id: rule.id,
        name: rule.name,
        layer: rule.source,
        origin: rule.origin,
        kind: rule.kind,
        order: rule.order,
        priority: rule.priority,
        ruleRevision: rule.ruleRevision,
        digest: rule.digest,
        section: definition.name,
        sectionOrder: definition.order,
        blockSha256: sha256(block),
      })
    }
    if (blocks.length > 0) {
      const heading = [`## ${definition.title}`]
      if (sections.length === 0) heading.push(APPLICABILITY_LINE)
      sections.push({
        name: definition.name,
        order: definition.order,
        interpolate: false,
        text: [...heading, ...blocks].join('\n\n'),
      })
    }
  }
  return {
    enabled: true,
    sections,
    rules: includedRules,
    deduped,
    text: sections.map(section => section.text).join('\n\n'),
    stateRevision: state.revision,
    pluginVersion: PLUGIN_VERSION,
    compositionDigest: digestJson({ sections, deduped }),
  }
}

/** Stable descriptors only; no registration side effects. */
export function promptSectionDescriptors(state) {
  return composePrompt(state).sections.map(section => ({ ...section }))
}
