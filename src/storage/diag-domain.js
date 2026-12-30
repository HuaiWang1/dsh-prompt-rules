/** Host adapter for the independent diagnostics metadata domain. */
import { z } from 'zod'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { RevisionConflictError, StorageError } from '../errors.js'
import { clone } from '../rules/digest.js'

export const PROMPT_RULES_DIAG_DOMAIN_NAME = 'dsh_prompt_rules_diag'
export const PROMPT_RULES_DIAG_STATE_KEY = 'current'

const diagnosticStateSchema = z.custom(value =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && Number.isInteger(value.schemaVersion), {
  message: 'dsh-prompt-rules diagnostics must be an object with an integer schemaVersion',
})

export const rulesDiagDomainSpec = defineDomain({
  name: PROMPT_RULES_DIAG_DOMAIN_NAME,
  version: 1,
  layout: 'single',
  tables: { state: domainTable(diagnosticStateSchema) },
})

export class DshDiagDomainStore {
  constructor(domain) {
    this.domain = domain
    this.closed = false
  }

  async read() {
    if (this.closed) throw new StorageError('Diagnostics domain is closed', { code: 'PROMPT_RULES_STORAGE_CLOSED' })
    const value = this.domain.table('state').get(PROMPT_RULES_DIAG_STATE_KEY)
    return value === undefined ? null : clone(value)
  }

  async write(next, { expectedRevision } = {}) {
    if (this.closed) throw new StorageError('Diagnostics domain is closed', { code: 'PROMPT_RULES_STORAGE_CLOSED' })
    const table = this.domain.table('state')
    const actual = table.get(PROMPT_RULES_DIAG_STATE_KEY)?.revision ?? null
    if (expectedRevision !== undefined && expectedRevision !== actual) {
      throw new RevisionConflictError({ layer: 'diagnostics', expected: expectedRevision, actual })
    }
    await table.put(PROMPT_RULES_DIAG_STATE_KEY, clone(next))
    return { revision: next.revision }
  }

  async close() {
    if (this.closed) return
    this.closed = true
    await this.domain.close()
  }
}

export async function openDshDiagnosticsStore(storageDomain) {
  if (storageDomain === undefined || typeof storageDomain.open !== 'function') {
    throw new TypeError('openDshDiagnosticsStore requires ctx.storageDomain')
  }
  return new DshDiagDomainStore(await storageDomain.open(rulesDiagDomainSpec))
}
