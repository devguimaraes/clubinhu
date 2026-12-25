export type LiveErrorCode =
  | "VALIDATION_ERROR"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT";

export class LiveError extends Error {
  readonly code: LiveErrorCode;
  readonly status: number;

  constructor(code: LiveErrorCode, status: number, message: string) {
    super(message);
    this.name = "LiveError";
    this.code = code;
    this.status = status;
  }
}
