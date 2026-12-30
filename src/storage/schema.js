/** Versioned, dependency-free structural validation for the dsh-prompt-rules state document. */
import { StateValidationError } from '../errors.js'
import { digestJson, sha256 } from '../rules/digest.js'

export const STATE_SCHEMA_VERSION = 1
export const MAX_UNPINNED_HISTORY = 30
export const LAYERS = Object.freeze(['base', 'custom'])
export const RULE_KINDS = Object.freeze(['ordinary', 'boundary'])
export const ORIGINS = Object.freeze(['official', 'user'])
export const CONFLICT_STATUSES = Object.freeze(['clear', 'conflict', 'undetermined'])

export function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function invalid(path, message) {
  throw new StateValidationError(`Invalid dsh-prompt-rules state at ${path}: ${message}`, { path, reason: message })
}

function assert(condition, path, message) {
  if (!condition) invalid(path, message)
}

function validateString(value, path, { nonEmpty = false } = {}) {
  assert(typeof value === 'string', path, 'expected string')
  if (nonEmpty) assert(value.trim().length > 0, path, 'must not be empty')
}

function validateTimestamp(value, path) {
  assert(typeof value === 'number' && Number.isFinite(value) && value >= 0, path, 'expected finite non-negative timestamp')
}

export function validateRule(rule, layer, path = 'rule') {
  assert(isPlainObject(rule), path, 'expected rule object')
  validateString(rule.id, `${path}.id`, { nonEmpty: true })
  assert(rule.id.length <= 160 && !/[\s\u0000-\u001f\u007f]/.test(rule.id), `${path}.id`, 'must be 1..160 non-whitespace, non-control characters')
  validateString(rule.name, `${path}.name`, { nonEmpty: true })
  validateString(rule.text, `${path}.text`, { nonEmpty: true })
  validateString(rule.appliesTo, `${path}.appliesTo`)
  validateString(rule.trigger, `${path}.trigger`)
  assert(typeof rule.enabled === 'boolean', `${path}.enabled`, 'expected boolean')
  assert(Number.isInteger(rule.priority), `${path}.priority`, 'expected integer')
  assert(RULE_KINDS.includes(rule.kind), `${path}.kind`, `expected one of ${RULE_KINDS.join(', ')}`)
  assert(Number.isInteger(rule.order) && rule.order >= 0, `${path}.order`, 'expected non-negative integer')
  assert(rule.source === layer, `${path}.source`, `must equal container layer "${layer}"`)
  assert(ORIGINS.includes(rule.origin), `${path}.origin`, `expected one of ${ORIGINS.join(', ')}`)
  validateTimestamp(rule.createdAt, `${path}.createdAt`)
  validateTimestamp(rule.updatedAt, `${path}.updatedAt`)
  assert(Number.isInteger(rule.ruleRevision) && rule.ruleRevision >= 1, `${path}.ruleRevision`, 'expected integer >= 1')
  assert(rule.digest === sha256(rule.text), `${path}.digest`, 'does not match SHA-256 of rule.text')
  return rule
}

function validateRules(rules, layer, path, { requireOrdered = true } = {}) {
  assert(Array.isArray(rules), path, 'expected array')
  rules.forEach((rule, index) => {
    validateRule(rule, layer, `${path}[${index}]`)
    if (requireOrdered) assert(rule.order === index, `${path}[${index}].order`, `must equal index ${index}`)
  })
}

function validateLayer(layer, name, path) {
  assert(isPlainObject(layer), path, 'expected layer object')
  assert(Number.isInteger(layer.revision) && layer.revision >= 0, `${path}.revision`, 'expected non-negative integer')
  validateTimestamp(layer.updatedAt, `${path}.updatedAt`)
  validateRules(layer.rules, name, `${path}.rules`)
  if (name === 'base') assert(layer.officialVersion === null || typeof layer.officialVersion === 'string', `${path}.officialVersion`, 'expected string or null')
  else assert(!('officialVersion' in layer) || layer.officialVersion === undefined, `${path}.officialVersion`, 'custom layer has no officialVersion')
}

function validateSnapshot(snapshot, layer, path) {
  assert(isPlainObject(snapshot), path, 'expected snapshot object')
  validateString(snapshot.id, `${path}.id`, { nonEmpty: true })
  assert(snapshot.layer === layer, `${path}.layer`, `must equal "${layer}"`)
  assert(Number.isInteger(snapshot.revision) && snapshot.revision >= 0, `${path}.revision`, 'expected non-negative integer')
  validateTimestamp(snapshot.createdAt, `${path}.createdAt`)
  validateString(snapshot.reason, `${path}.reason`, { nonEmpty: true })
  assert(typeof snapshot.pinned === 'boolean', `${path}.pinned`, 'expected boolean')
  assert(snapshot.label === null || typeof snapshot.label === 'string', `${path}.label`, 'expected string or null')
  validateRules(snapshot.rules, layer, `${path}.rules`)
  assert(snapshot.rulesSha256 === digestJson(snapshot.rules), `${path}.rulesSha256`, 'does not match rules digest')
  assert(isPlainObject(snapshot.conflict), `${path}.conflict`, 'expected conflict summary object')
  assert(CONFLICT_STATUSES.includes(snapshot.conflict.status), `${path}.conflict.status`, 'unknown conflict status')
  assert(Array.isArray(snapshot.conflict.codes), `${path}.conflict.codes`, 'expected string array')
  snapshot.conflict.codes.forEach((code, index) => validateString(code, `${path}.conflict.codes[${index}]`))
  if (snapshot.officialVersion !== undefined) validateString(snapshot.officialVersion, `${path}.officialVersion`, { nonEmpty: true })
}

function validateHistory(history, layer, layerRevision, path) {
  assert(Array.isArray(history), path, 'expected array')
  let previousRevision = -1
  history.forEach((snapshot, index) => {
    validateSnapshot(snapshot, layer, `${path}[${index}]`)
    assert(snapshot.revision > previousRevision, `${path}[${index}].revision`, 'snapshot revisions must be strictly increasing')
    previousRevision = snapshot.revision
  })
  assert(history.length > 0, path, 'history must contain the initial snapshot')
  assert(history[history.length - 1].revision === layerRevision, path, 'history must end at the current layer revision')
}

function validateOfficialVersions(officialVersions) {
  assert(isPlainObject(officialVersions), 'officialVersions', 'expected object map')
  for (const [version, entry] of Object.entries(officialVersions)) {
    const path = `officialVersions[${JSON.stringify(version)}]`
    assert(isPlainObject(entry), path, 'expected official entry')
    assert(entry.version === version, `${path}.version`, 'key/version mismatch')
    validateString(version, `${path}.version`, { nonEmpty: true })
    validateRules(entry.rules, 'base', `${path}.rules`)
    entry.rules.forEach((rule, index) => {
      assert(rule.origin === 'official', `${path}.rules[${index}].origin`, 'official catalog must contain official rules')
    })
    assert(entry.digest === digestJson(entry.rules), `${path}.digest`, 'official digest mismatch')
  }
}

/**
 * Validate and return the same object. Throws StateValidationError with a
 * stable path. This is used before every durable write and after every load.
 */
export function validateState(state) {
  assert(isPlainObject(state), 'state', 'expected plain object')
  assert(state.schemaVersion === STATE_SCHEMA_VERSION, 'schemaVersion', `expected ${STATE_SCHEMA_VERSION}`)
  assert(Number.isInteger(state.revision) && state.revision >= 0, 'revision', 'expected non-negative integer')
  validateString(state.pluginVersion, 'pluginVersion', { nonEmpty: true })
  assert(typeof state.enabled === 'boolean', 'enabled', 'expected boolean')
  validateTimestamp(state.createdAt, 'createdAt')
  validateTimestamp(state.updatedAt, 'updatedAt')
  validateLayer(state.base, 'base', 'base')
  validateLayer(state.custom, 'custom', 'custom')
  validateOfficialVersions(state.officialVersions)
  if (state.base.officialVersion !== null) {
    assert(Object.hasOwn(state.officialVersions, state.base.officialVersion), 'base.officialVersion', 'references an unknown official version')
  }
  assert(isPlainObject(state.history), 'history', 'expected object')
  validateHistory(state.history.base, 'base', state.base.revision, 'history.base')
  validateHistory(state.history.custom, 'custom', state.custom.revision, 'history.custom')
  assert(Array.isArray(state.migrations), 'migrations', 'expected array')
  state.migrations.forEach((entry, index) => {
    const path = `migrations[${index}]`
    assert(isPlainObject(entry), path, 'expected object')
    validateString(entry.id, `${path}.id`, { nonEmpty: true })
    validateTimestamp(entry.at, `${path}.at`)
    assert(Number.isInteger(entry.fromVersion) && Number.isInteger(entry.toVersion), path, 'expected integer versions')
    validateString(entry.description, `${path}.description`, { nonEmpty: true })
  })
  assert(Array.isArray(state.migrationBackups), 'migrationBackups', 'expected array')
  state.migrationBackups.forEach((entry, index) => {
    const path = `migrationBackups[${index}]`
    assert(isPlainObject(entry), path, 'expected object')
    validateString(entry.id, `${path}.id`, { nonEmpty: true })
    validateTimestamp(entry.at, `${path}.at`)
    assert(Number.isInteger(entry.fromVersion) && entry.toVersion === STATE_SCHEMA_VERSION, path, 'invalid backup version record')
    assert('backup' in entry, `${path}.backup`, 'missing pre-migration backup')
  })
  const ids = new Set()
  for (const layer of LAYERS) {
    for (const rule of state[layer].rules) {
      assert(!ids.has(rule.id), `${layer}.rules`, `duplicate rule id "${rule.id}" across containers`)
      ids.add(rule.id)
    }
  }
  return state
}

/** Keep all pinned snapshots plus the newest maxUnpinned unpinned ones. */
export function pruneSnapshots(snapshots, maxUnpinned = MAX_UNPINNED_HISTORY) {
  const pinned = snapshots.filter(snapshot => snapshot.pinned)
  const unpinned = snapshots.filter(snapshot => !snapshot.pinned)
  const keepUnpinned = new Set(unpinned
    .slice()
    .sort((a, b) => b.revision - a.revision)
    .slice(0, maxUnpinned)
    .map(snapshot => snapshot.id))
  return snapshots
    .filter(snapshot => snapshot.pinned || keepUnpinned.has(snapshot.id))
    .sort((a, b) => a.revision - b.revision)
}
