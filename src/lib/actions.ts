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

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Unexpected error";
}
