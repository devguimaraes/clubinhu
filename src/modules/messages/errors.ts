export type MessageErrorCode = "VALIDATION_ERROR" | "FORBIDDEN" | "NOT_FOUND";

export class MessageError extends Error {
  readonly code: MessageErrorCode;
  readonly status: number;

  constructor(code: MessageErrorCode, status: number, message: string) {
    super(message);
    this.name = "MessageError";
    this.code = code;
    this.status = status;
  }
}
