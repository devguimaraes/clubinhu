export type WordGameErrorCode =
  | "VALIDATION_ERROR"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT";

export class WordGameError extends Error {
  readonly code: WordGameErrorCode;
  readonly status: number;

  constructor(code: WordGameErrorCode, status: number, message: string) {
    super(message);
    this.name = "WordGameError";
    this.code = code;
    this.status = status;
  }
}
