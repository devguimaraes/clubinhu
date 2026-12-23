export type ModerationErrorCode =
  | "VALIDATION_ERROR"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_OPERATION";

export class ModerationError extends Error {
  readonly code: ModerationErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: ModerationErrorCode,
    status: number,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ModerationError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
