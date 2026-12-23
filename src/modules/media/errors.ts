export type MediaErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_URL"
  | "MEDIA_MISMATCH"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR";

export class MediaError extends Error {
  readonly code: MediaErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: MediaErrorCode,
    status: number,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "MediaError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
