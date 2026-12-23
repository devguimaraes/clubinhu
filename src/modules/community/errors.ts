export type CommunityErrorCode =
  | "VALIDATION_ERROR"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_MEDIA"
  | "SSRF_BLOCKED"
  | "PREVIEW_FAILED";

export class CommunityError extends Error {
  readonly code: CommunityErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: CommunityErrorCode,
    status: number,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "CommunityError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
