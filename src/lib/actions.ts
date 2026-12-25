import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";

/** Uniform result returned by every server action. */
export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

/** An expected, user-facing failure (validation, workflow rule, permission). */
export class AppError extends Error {
  readonly code: "BAD_REQUEST" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "RATE_LIMITED" | "UNAUTHENTICATED";

  constructor(
    message: string,
    code: "BAD_REQUEST" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "RATE_LIMITED" | "UNAUTHENTICATED" = "BAD_REQUEST",
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

export function zodFieldErrors(error: ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }
  return fieldErrors;
}

/**
 * Runs a server action body and converts expected failures into an ActionResult.
 * Next.js control-flow errors (redirect, notFound) are re-thrown untouched.
 * Unexpected errors are logged server-side and reported generically to the user.
 */
export async function runAction<T>(body: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await body();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AppError) {
      return { ok: false, error: error.message };
    }
    if (error instanceof ZodError) {
      return { ok: false, error: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(error) };
    }
    console.error("[action] unexpected error", error);
    return { ok: false, error: "Something went wrong. Please try again or contact the organisers." };
  }
}

/**
 * State returned by form actions used with React's useActionState. `values` echoes
 * non-secret fields so the form keeps what was typed (React resets uncontrolled
 * fields after an action). Passwords are never echoed.
 */
export interface FormState {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
}

/**
 * A validation failure on one field found after schema parsing (an upload, a rule that
 * depends on settings or the database). Throw it inside runFormAction to have it shown
 * next to the field like any other validation error.
 */
export function fieldError(field: string, message: string): ZodError {
  return new ZodError([{ code: "custom", path: [field], message, input: undefined }]);
}

export function invalidForm(error: ZodError, values?: Record<string, string>): FormState {
  return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(error), values };
}

/**
 * Runs a form action body, re-throwing Next.js control flow (redirect) and turning
 * expected failures into a FormState. Unexpected errors are logged server-side only.
 */
export async function runFormAction<S extends FormState = FormState>(
  values: Record<string, string> | undefined,
  body: () => Promise<NoInfer<S>>,
): Promise<S | FormState> {
  try {
    return await body();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AppError) return { ok: false, message: error.message, values };
    if (error instanceof ZodError) return invalidForm(error, values);
    console.error("[form] unexpected error", error);
    return { ok: false, message: "Something went wrong. Please try again or contact the organisers.", values };
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Unexpected error";
}
