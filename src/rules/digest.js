/** Deterministic hashing/JSON helpers. No randomness and no locale-dependent ordering. */
import { createHash } from 'node:crypto'

export function sha256(value) {
  const input = typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)
  return createHash('sha256').update(input).digest('hex')
}

/** Stable JSON with sorted object keys; array order is significant. */
export function canonicalJson(value) {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError('canonicalJson rejects non-finite numbers')
    const encoded = JSON.stringify(value)
    return encoded === undefined ? 'null' : encoded
  }
  if (Array.isArray(value)) return `[${value.map(item => item === undefined ? 'null' : canonicalJson(item)).join(',')}]`
  const keys = Object.keys(value).filter(key => value[key] !== undefined).sort()
  return `{${keys.map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`
}

export function digestJson(value) {
  return sha256(canonicalJson(value))
}

export function clone(value) {
  return structuredClone(value)
}

export function deepEqual(a, b) {
  return canonicalJson(a) === canonicalJson(b)
}
