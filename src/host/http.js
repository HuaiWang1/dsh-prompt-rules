/** Optional local Web route adapter for PromptRulesHostApi. No dynamic method dispatch. */
export const PROMPT_RULES_API_PATH = '/dsh-prompt-rules/api'
export const PROMPT_RULES_API_MAX_BODY_BYTES = 32_000_000

function writeJson(res, status, payload) {
  if (res.writableEnded || res.destroyed) return
  const text = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-length': Buffer.byteLength(text),
  })
  res.end(text)
}

function statusFor(error) {
  if (error?.code === 'PROMPT_RULES_REVISION_CONFLICT') return 409
  if (error?.code === 'PROMPT_RULES_API_BAD_JSON' || error?.code === 'PROMPT_RULES_API_TOO_LARGE') return error.code === 'PROMPT_RULES_API_TOO_LARGE' ? 413 : 400
  if (typeof error?.code === 'string' && (
    error.code === 'PROMPT_RULES_API_INVALID_ARGUMENT' || error.code === 'PROMPT_RULES_API_UNKNOWN_ACTION'
    || error.code === 'PROMPT_RULES_VALIDATION' || error.code === 'PROMPT_RULES_NOT_FOUND'
    || error.code === 'PROMPT_RULES_DIAGNOSTIC_INVALID'
  )) return error.code === 'PROMPT_RULES_NOT_FOUND' ? 404 : 400
  return 500
}

function errorPayload(error) {
  const code = typeof error?.code === 'string' && /^PROMPT_RULES_[A-Z0-9_]{1,60}$/.test(error.code)
    ? error.code : 'PROMPT_RULES_API_ERROR'
  const messages = {
    PROMPT_RULES_API_TOO_LARGE: 'Request body is too large',
    PROMPT_RULES_API_BAD_JSON: 'Request body must be valid UTF-8 JSON',
    PROMPT_RULES_API_UNKNOWN_ACTION: 'Unknown settings operation',
    PROMPT_RULES_API_INVALID_ARGUMENT: 'Invalid request arguments',
    PROMPT_RULES_REVISION_CONFLICT: 'Revision conflict',
    PROMPT_RULES_VALIDATION: 'Invalid rule or revision',
    PROMPT_RULES_NOT_FOUND: 'Requested entry was not found',
    PROMPT_RULES_DIAGNOSTIC_INVALID: 'Invalid diagnostic metadata',
    PROMPT_RULES_PREVIEW_FAILED: 'Static preview unavailable',
  }
  const message = messages[code] ?? 'DSH Prompt Rules host API failed'
  const details = {}
  if (code === 'PROMPT_RULES_REVISION_CONFLICT') {
    const source = error.details ?? {}
    if (['state','diagnostics','base','custom'].includes(source.layer)) details.layer = source.layer
    for (const key of ['expected','actual']) {
      if (source[key] === null || Number.isSafeInteger(source[key])) details[key] = source[key]
    }
  }
  return { ok: false, error: { code, message, details } }
}

async function readBody(req, maxBytes) {
  const chunks = []
  let total = 0
  const stream = req.iterator?.({ destroyOnReturn: false }) ?? req
  for await (const part of stream) {
    const chunk = Buffer.isBuffer(part) ? part : Buffer.from(part)
    total += chunk.length
    if (total > maxBytes) {
      req.resume?.()
      const error = new Error('Request body is too large')
      error.code = 'PROMPT_RULES_API_TOO_LARGE'
      throw error
    }
    chunks.push(chunk)
  }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)) }
  catch { throw Object.assign(new Error('Invalid UTF-8'), { code: 'PROMPT_RULES_API_BAD_JSON' }) }
}

/**
 * @param {{dispatch: (action: string, args?: object) => Promise<unknown>}} hostApi
 */
export function createPromptRulesHttpHandler(hostApi, { maxBodyBytes = PROMPT_RULES_API_MAX_BODY_BYTES } = {}) {
  return async function handlePromptRulesHttp(req, res) {
    try {
      if (req.method !== 'POST') {
        res.setHeader('allow', 'POST')
        writeJson(res, 405, { ok: false, error: { code: 'PROMPT_RULES_API_METHOD_NOT_ALLOWED', message: 'Use POST with application/json', details: {} } })
        return
      }
      const contentType = String(req.headers['content-type'] ?? '').toLowerCase()
      if (contentType.split(';', 1)[0].trim() !== 'application/json') {
        writeJson(res, 415, { ok: false, error: { code: 'PROMPT_RULES_API_CONTENT_TYPE', message: 'Content-Type must be application/json', details: {} } })
        return
      }
      if (Number(req.headers['content-length']) > maxBodyBytes) {
        req.resume?.()
        throw Object.assign(new Error('Body size'), { code: 'PROMPT_RULES_API_TOO_LARGE' })
      }
      const raw = await readBody(req, maxBodyBytes)
      let body
      try { body = JSON.parse(raw) } catch {
        const error = new Error('Request body must be valid JSON')
        error.code = 'PROMPT_RULES_API_BAD_JSON'
        throw error
      }
      if (body === null || typeof body !== 'object' || Array.isArray(body) || typeof body.action !== 'string') {
        const error = new Error('Request body must be { action: string, args?: object }')
        error.code = 'PROMPT_RULES_API_INVALID_ARGUMENT'
        throw error
      }
      if (body.args !== undefined && (body.args === null || typeof body.args !== 'object' || Array.isArray(body.args))) {
        const error = new Error('args must be an object when supplied')
        error.code = 'PROMPT_RULES_API_INVALID_ARGUMENT'
        throw error
      }
      const result = await hostApi.dispatch(body.action, body.args ?? {})
      writeJson(res, 200, { ok: true, result })
    } catch (error) {
      writeJson(res, statusFor(error), errorPayload(error))
    }
  }
}
