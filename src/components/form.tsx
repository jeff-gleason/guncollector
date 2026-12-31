"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { FormState } from "@/lib/types";

type Action = (state: FormState, data: FormData) => Promise<FormState>;

/**
 * Submits through onSubmit rather than the form's action prop, because React
 * empties a form after its action runs and people would lose what they typed
 * when a field is rejected.
 */
export function ActionForm({
  action,
  submitLabel,
  pendingLabel = "Saving…",
  secondary,
  className = "",
  children,
}: {
  action: Action;
  submitLabel: string;
  pendingLabel?: string;
  secondary?: { label: string; name: string; value: string };
  className?: string;
  children?: React.ReactNode;
}) {
  const [state, submit, pending] = useActionState(action, null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { submitter } = event.nativeEvent as SubmitEvent;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => submit(data));
  }

  return (
    <form onSubmit={onSubmit} className={className}>
      {children}
      <div aria-live="polite">
        {state?.error && <p className="mt-4 text-danger">{state.error}</p>}
        {state?.ok && <p className="mt-4 text-good">{state.ok}</p>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn btn-primary" disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </button>
        {secondary && (
          <button className="btn" name={secondary.name} value={secondary.value} disabled={pending}>
            {secondary.label}
          </button>
        )}
      </div>
    </form>
  );
}
