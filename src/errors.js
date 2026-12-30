/** Stable error codes for the DSH Prompt Rules rule core. */

export class PromptRulesError extends Error {
  constructor(code, message, details = {}) {
    super(message, details.cause === undefined ? undefined : { cause: details.cause })
    this.name = new.target.name
    this.code = code
    this.details = details
  }
}

export class RuleValidationError extends PromptRulesError {
  constructor(message, details = {}) {
    super('PROMPT_RULES_VALIDATION', message, details)
  }
}

export class StateValidationError extends PromptRulesError {
  constructor(message, details = {}) {
    super('PROMPT_RULES_STATE_INVALID', message, details)
  }
}

export class PromptRulesNotFoundError extends PromptRulesError {
  constructor(message, details = {}) {
    super('PROMPT_RULES_NOT_FOUND', message, details)
  }
}

export class RevisionConflictError extends PromptRulesError {
  constructor({ layer = 'state', expected, actual }) {
    super('PROMPT_RULES_REVISION_CONFLICT', `Prompt Rules ${layer} revision conflict: expected ${String(expected)}, actual ${String(actual)}`, {
      layer, expected, actual,
    })
  }
}

export class MigrationError extends PromptRulesError {
  constructor(message, details = {}) {
    super(details.code ?? 'PROMPT_RULES_MIGRATION', message, details)
  }
}

export class StorageError extends PromptRulesError {
  constructor(message, details = {}) {
    super(details.code ?? 'PROMPT_RULES_STORAGE', message, details)
  }
}
