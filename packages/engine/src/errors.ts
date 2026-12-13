export type DraftErrorCode =
  | 'INVALID_PHASE'
  | 'INVALID_CONFIG'
  | 'UNKNOWN_HERO'
  | 'HERO_UNAVAILABLE'
  | 'NOTHING_TO_UNDO'
  | 'INVALID_SLOT'
  | 'ALREADY_PAUSED'
  | 'NOT_PAUSED';

export class DraftError extends Error {
  readonly code: DraftErrorCode;

  constructor(code: DraftErrorCode, message: string) {
    super(message);
    this.name = 'DraftError';
    this.code = code;
  }
}

export function isDraftError(error: unknown): error is DraftError {
  return error instanceof DraftError;
}
