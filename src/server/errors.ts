import { ZodError } from "zod";

/** Error codes and their HTTP status (AD-11). */
const STATUS = {
  VALIDATION_FAILED: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  ALREADY_MEMBER: 409,
  VERSION_CONFLICT: 409,
  EXPENSE_DELETED: 409,
  BALANCE_NOT_ZERO: 409,
  CURRENCY_LOCKED: 409,
  ZERO_SUM_VIOLATION: 500,
} as const;

export type ErrorCode = keyof typeof STATUS;

export type ErrorEnvelope = {
  error: {
    code: ErrorCode | "INTERNAL";
    message: string;
    fields?: Record<string, string>;
    /** The record as it is now, on VERSION_CONFLICT (AD-8). */
    current?: unknown;
  };
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly fields?: Record<string, string>;
  readonly current?: unknown;

  constructor(code: ErrorCode, message: string, fields?: Record<string, string>, current?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.fields = fields;
    this.current = current;
  }
}

export function forbidden(message = "You don't have permission to do that."): AppError {
  return new AppError("FORBIDDEN", message);
}

export function notFound(message = "Not found."): AppError {
  return new AppError("NOT_FOUND", message);
}

/** Turns a ZodError into a VALIDATION_FAILED AppError with one message per field. */
export function validationError(error: ZodError): AppError {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_";
    if (!(key in fields)) fields[key] = issue.message;
  }
  return new AppError("VALIDATION_FAILED", "Check the highlighted fields and try again.", fields);
}

/** Maps any thrown value to an AD-11 envelope response. Unknown errors become a 500 without details. */
export function errorResponse(error: unknown): Response {
  if (error instanceof ZodError) error = validationError(error);
  if (error instanceof AppError) {
    const body: ErrorEnvelope = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.fields ? { fields: error.fields } : {}),
        ...(error.current !== undefined ? { current: error.current } : {}),
      },
    };
    return Response.json(body, { status: STATUS[error.code] });
  }
  console.error(error);
  const body: ErrorEnvelope = { error: { code: "INTERNAL", message: "Something went wrong. Try again." } };
  return Response.json(body, { status: 500 });
}
