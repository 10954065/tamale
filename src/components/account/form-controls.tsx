"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { CircleAlert, CircleCheck, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormState } from "@/lib/actions";
import { cn } from "@/lib/utils";

function FormMessage({ ok, message }: { ok: boolean; message: string }) {
  const Icon = ok ? CircleCheck : CircleAlert;
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm",
        ok ? "border-success/30 bg-success/8 text-success" : "border-danger/30 bg-danger/6 text-danger",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{message}</p>
    </div>
  );
}

/**
 * Form-level outcome message, announced to assistive technology. Both live regions
 * stay mounted so a message added later is announced; while empty they are taken
 * out of the layout so they add no spacing.
 */
export function FormAlert({ state }: { state: FormState | null }) {
  const message = state?.message;
  return (
    <>
      <div role="alert" className="empty:absolute">
        {message && !state?.ok ? <FormMessage ok={false} message={message} /> : null}
      </div>
      <div role="status" className="empty:absolute">
        {message && state?.ok ? <FormMessage ok message={message} /> : null}
      </div>
    </>
  );
}

interface FieldShellProps {
  id: string;
  label: string;
  hint?: ReactNode;
  errors?: string[];
  children: ReactNode;
}

/** Label, hint and error list around a form control; the control is passed as children. */
export function FieldShell({ id, label, hint, errors, children }: FieldShellProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-semibold text-charcoal">
        {label}
      </Label>
      {children}
      {hint && !errors?.length ? (
        <p id={`${id}-hint`} className="text-xs text-charcoal-500">
          {hint}
        </p>
      ) : null}
      {errors?.length ? (
        <ul id={`${id}-error`} className="space-y-0.5 text-sm text-danger">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type TextFieldProps = Omit<ComponentProps<"input">, "id" | "name"> & {
  name: string;
  label: string;
  hint?: ReactNode;
  errors?: string[];
};

const INPUT_CLASS = "h-11 bg-white text-base sm:text-sm";

export function TextField({ name, label, hint, errors, className, ...inputProps }: TextFieldProps) {
  const id = useId();
  const describedBy = errors?.length ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      <Input
        id={id}
        name={name}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy}
        className={cn(INPUT_CLASS, className)}
        {...inputProps}
      />
    </FieldShell>
  );
}

type PasswordFieldProps = Omit<TextFieldProps, "type">;

/** Password input with a show/hide toggle (helpful on phones). */
export function PasswordField({ name, label, hint, errors, className, ...inputProps }: PasswordFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const describedBy = errors?.length ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={describedBy}
          className={cn(INPUT_CLASS, "pr-11", className)}
          {...inputProps}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-charcoal-500 outline-none hover:text-forest-800 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
    </FieldShell>
  );
}

/** Primary submit button that shows progress while the form action runs. */
export function SubmitButton({ children, pendingLabel, className }: { children: ReactNode; pendingLabel: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={cn(
        "inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-forest-800 px-5 font-display text-base font-bold uppercase tracking-wide text-cream transition-colors outline-none hover:bg-forest-700 focus-visible:ring-3 focus-visible:ring-gold-400/60 disabled:cursor-progress disabled:opacity-80",
        className,
      )}
    >
      {pending ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
      {pending ? pendingLabel : children}
    </button>
  );
}
