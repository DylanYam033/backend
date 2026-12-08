export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_SERVICE_TYPE'
  | 'INVALID_STATUS'
  | 'INVALID_FILE'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_TRANSITION'
  | 'INTERNAL_ERROR';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  INVALID_SERVICE_TYPE: 400,
  INVALID_STATUS: 400,
  INVALID_FILE: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_TRANSITION: 409,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }

  get status() {
    return STATUS[this.code];
  }
}
