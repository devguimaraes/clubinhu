export type IdentityErrorCode =
  | "UNAUTHENTICATED"
  | "SUSPENDED"
  | "FORBIDDEN"
  | "PROFILE_REQUIRED"
  | "NOT_FOUND"
  | "INVALID_INVITATION"
  | "HANDLE_TAKEN"
  | "INVALID_MEDIA"
  | "VALIDATION_ERROR";

export class IdentityError extends Error {
  readonly code: IdentityErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: IdentityErrorCode,
    status: number,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "IdentityError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
