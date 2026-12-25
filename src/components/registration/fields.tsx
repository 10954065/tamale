"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { FileUp, LoaderCircle } from "lucide-react";
import { FieldShell } from "@/components/account/form-controls";
import type { FormState } from "@/lib/actions";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";

const CONTROL_CLASS =
  "w-full rounded-lg border border-input bg-white px-3 text-base text-charcoal transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm";

function describedBy(id: string, errors?: string[], hint?: ReactNode): string | undefined {
  if (errors?.length) return `${id}-error`;
  return hint ? `${id}-hint` : undefined;
}

/**
 * Runs a form's server action without <form action>, so React does not reset the
 * form afterwards (chosen files and typed values survive a validation error). After a
 * failed submission the first invalid field receives focus.
 */
export function useManualAction(action: (previous: FormState | null, formData: FormData) => Promise<FormState>) {
  const [state, dispatch, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state || state.ok) return;
    const form = formRef.current;
    const firstInvalid = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (firstInvalid) firstInvalid.focus();
    else form?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return { state, pending, onSubmit, formRef, errors: state?.fieldErrors ?? {} };
}

export function FormSection({
  step,
  title,
  description,
  children,
}: {
  step: number;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <fieldset className="relative rounded-2xl border border-sand-300 bg-white p-5 shadow-[0_1px_0_rgb(16_54_41/0.04)] sm:p-7">
      <legend className="sr-only">{title}</legend>
      <div className="mb-5 flex items-start gap-4" aria-hidden>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-forest-800 font-display text-lg font-extrabold text-gold-400">
          {step}
        </span>
        <div>
          <p className="font-display text-xl font-extrabold uppercase leading-tight text-forest-950">{title}</p>
          {description ? <p className="mt-0.5 text-sm text-charcoal-500">{description}</p> : null}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </fieldset>
  );
}

export function FieldGrid({ children, columns = 2 }: { children: ReactNode; columns?: 2 | 3 }) {
  return <div className={cn("grid gap-5", columns === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3")}>{children}</div>;
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectFieldProps {
  name: string;
  label: string;
  options: SelectOption[];
  placeholder?: string;
  hint?: ReactNode;
  errors?: string[];
  required?: boolean;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  autoComplete?: string;
}

export function SelectField({ name, label, options, placeholder, hint, errors, onValueChange, value, defaultValue, ...rest }: SelectFieldProps) {
  const id = useId();
  const controlled = value !== undefined;
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      <select
        id={id}
        name={name}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy(id, errors, hint)}
        className={cn(CONTROL_CLASS, "h-11 pr-8")}
        {...(controlled ? { value } : { defaultValue: defaultValue ?? "" })}
        onChange={(event) => onValueChange?.(event.target.value)}
        {...rest}
      >
        <option value="">{placeholder ?? "Select…"}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

interface TextareaFieldProps {
  name: string;
  label: string;
  hint?: ReactNode;
  errors?: string[];
  defaultValue?: string;
  maxLength?: number;
  rows?: number;
  required?: boolean;
}

export function TextareaField({ name, label, hint, errors, rows = 3, ...rest }: TextareaFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      <textarea
        id={id}
        name={name}
        rows={rows}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy(id, errors, hint)}
        className={cn(CONTROL_CLASS, "min-h-20 py-2.5")}
        {...rest}
      />
    </FieldShell>
  );
}

interface FileFieldProps {
  name: string;
  label: string;
  accept: string;
  maxBytes: number;
  hint?: ReactNode;
  errors?: string[];
  required?: boolean;
  /** Show a thumbnail of the chosen (or current) image. */
  imagePreview?: boolean;
  currentUrl?: string | null;
  currentLabel?: string;
}

/**
 * File input with a size check before upload (so an oversized file is caught at once,
 * not after a long upload) and an optional preview.
 */
export function FileField({ name, label, accept, maxBytes, hint, errors, required, imagePreview, currentUrl, currentLabel }: FileFieldProps) {
  const id = useId();
  const [localError, setLocalError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPreview(null);
    setChosen(null);
    setLocalError(null);
    if (!file) return;
    if (file.size > maxBytes) {
      setLocalError(`This file is ${formatBytes(file.size)}. The limit is ${formatBytes(maxBytes)}.`);
      event.target.value = "";
      return;
    }
    setChosen(`${file.name} · ${formatBytes(file.size)}`);
    if (imagePreview && file.type.startsWith("image/")) setPreview(URL.createObjectURL(file));
  }

  const shownErrors = localError ? [localError] : errors;
  const thumbnail = preview ?? (imagePreview ? currentUrl : null);
  return (
    <FieldShell id={id} label={label} hint={hint} errors={shownErrors}>
      <div
        className={cn(
          "flex items-center gap-4 rounded-xl border border-dashed border-sand-400 bg-cream-50 p-3 transition-colors focus-within:border-forest-600 focus-within:ring-3 focus-within:ring-ring/40",
          shownErrors?.length ? "border-danger bg-danger/5" : null,
        )}
      >
        {thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URLs and private files cannot go through next/image
          <img src={thumbnail} alt="" className="size-16 shrink-0 rounded-lg border border-sand-300 bg-white object-cover" />
        ) : (
          <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-white text-forest-700" aria-hidden>
            <FileUp className="size-6" />
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <input
            id={id}
            name={name}
            type="file"
            accept={accept}
            required={required}
            onChange={onChange}
            aria-invalid={shownErrors?.length ? true : undefined}
            aria-describedby={describedBy(id, shownErrors, hint)}
            className="block w-full text-sm text-charcoal-700 file:mr-3 file:rounded-md file:border-0 file:bg-forest-800 file:px-3 file:py-2 file:font-display file:text-sm file:font-bold file:uppercase file:tracking-wide file:text-cream hover:file:bg-forest-700"
          />
          <p className="truncate text-xs text-charcoal-500" aria-live="polite">
            {chosen ?? (currentUrl ? (currentLabel ?? "A file is already on record. Choose a new one only to replace it.") : null)}
          </p>
        </div>
      </div>
    </FieldShell>
  );
}

interface CheckboxFieldProps {
  name: string;
  label: ReactNode;
  errors?: string[];
  defaultChecked?: boolean;
  required?: boolean;
}

export function CheckboxField({ name, label, errors, defaultChecked, required }: CheckboxFieldProps) {
  const id = useId();
  return (
    <div className="space-y-1">
      <div className="flex items-start gap-3">
        <input
          id={id}
          name={name}
          type="checkbox"
          defaultChecked={defaultChecked}
          required={required}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={errors?.length ? `${id}-error` : undefined}
          className="mt-0.5 size-5 shrink-0 rounded border-sand-400 accent-forest-800"
        />
        <label htmlFor={id} className="text-sm leading-relaxed text-charcoal-700">
          {label}
        </label>
      </div>
      {errors?.length ? (
        <p id={`${id}-error`} className="pl-8 text-sm text-danger">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

export interface ChoiceOption {
  value: string;
  label: string;
  description?: string;
}

/** Large radio cards for a single, important choice. */
export function ChoiceCards({
  name,
  legend,
  options,
  value,
  onValueChange,
}: {
  name: string;
  legend: string;
  options: ChoiceOption[];
  value: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={legend} className="grid gap-3 sm:grid-cols-2">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <label
            key={option.value}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors focus-within:ring-3 focus-within:ring-ring/50",
              selected ? "border-forest-700 bg-forest-50" : "border-sand-300 bg-white hover:border-forest-300",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={selected}
              onChange={() => onValueChange(option.value)}
              className="mt-1 size-4 accent-forest-800"
            />
            <span>
              <span className="block font-semibold text-charcoal">{option.label}</span>
              {option.description ? <span className="mt-0.5 block text-sm text-charcoal-500">{option.description}</span> : null}
            </span>
          </label>
        );
      })}
    </div>
  );
}

/** Submit button driven by an explicit pending flag (manual dispatch has no form status). */
export function PendingButton({ pending, pendingLabel, children }: { pending: boolean; pendingLabel: string; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-forest-800 px-8 font-display text-base font-bold uppercase tracking-wide text-cream transition-colors outline-none hover:bg-forest-700 focus-visible:ring-3 focus-visible:ring-gold-400/60 disabled:cursor-progress disabled:opacity-80 sm:w-auto"
    >
      {pending ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
      {pending ? pendingLabel : children}
    </button>
  );
}
