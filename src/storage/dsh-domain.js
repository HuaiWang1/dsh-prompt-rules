/**
 * Optional Host adapter over DSH's public storageDomain service.
 * Only imported by the Host entry; the pure Node core has no DSH/zod imports.
 */
import { z } from 'zod'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { RevisionConflictError, StorageError } from '../errors.js'
import { clone } from '../rules/digest.js'

// DSH's public storage domain unit names allow [a-z][a-z0-9_]* only; the
// logical product namespace remains dsh-prompt-rules (package/UI/config/exports).
export const PROMPT_RULES_DOMAIN_NAME = 'dsh_prompt_rules'
export const PROMPT_RULES_STATE_KEY = 'current'

// The repository performs full structural validation. The domain boundary
// accepts old v0 images so migration and future-version refusal can report
// their own stable errors instead of losing the record to a generic schema failure.
const stateRecordSchema = z.custom(value =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && Number.isInteger(value.schemaVersion), {
  message: 'dsh-prompt-rules state must be an object with an integer schemaVersion',
})

export const rulesStateDomainSpec = defineDomain({
  name: PROMPT_RULES_DOMAIN_NAME,
  version: 1,
  layout: 'single',
  tables: {
    state: domainTable(stateRecordSchema),
  },
})

export class DshDomainStore {
  constructor(domain) {
    this.domain = domain
    this.closed = false
    this.writeCount = 0
  }

  async read() {
    if (this.closed) throw new StorageError('DSH storage domain is closed', { code: 'PROMPT_RULES_STORAGE_CLOSED' })
    const value = this.domain.table('state').get(PROMPT_RULES_STATE_KEY)
    return value === undefined ? null : clone(value)
  }

  async write(next, { expectedRevision } = {}) {
    if (this.closed) throw new StorageError('DSH storage domain is closed', { code: 'PROMPT_RULES_STORAGE_CLOSED' })
    const table = this.domain.table('state')
    const actual = table.get(PROMPT_RULES_STATE_KEY)?.revision ?? null
    if (expectedRevision !== undefined && expectedRevision !== actual) {
      throw new RevisionConflictError({ layer: 'state', expected: expectedRevision, actual })
    }
    await table.put(PROMPT_RULES_STATE_KEY, clone(next))
    this.writeCount += 1
    return { revision: next.revision }
  }

  async close() {
    if (this.closed) return
    this.closed = true
    await this.domain.close()
  }
}

export async function openDshDomainStore(storageDomain) {
  if (storageDomain === undefined || typeof storageDomain.open !== 'function') {
    throw new TypeError('openDshDomainStore requires ctx.storageDomain')
  }
  return new DshDomainStore(await storageDomain.open(rulesStateDomainSpec))
}
