export type GoalErrorCode =
  | "VALIDATION_ERROR"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT";

export class GoalError extends Error {
  readonly code: GoalErrorCode;
  readonly status: number;

  constructor(code: GoalErrorCode, status: number, message: string) {
    super(message);
    this.name = "GoalError";
    this.code = code;
    this.status = status;
  }
}
