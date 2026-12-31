import { ActionForm } from "./form";
import type { FormState } from "@/lib/types";

/** A delete that takes two deliberate steps: open it, then confirm. */
export function DeleteSection({
  label,
  warning,
  action,
}: {
  label: string;
  warning: string;
  action: (state: FormState, data: FormData) => Promise<FormState>;
}) {
  return (
    <details className="mt-12 border-t border-line pt-4">
      <summary className="min-h-11 content-center text-danger">{label}</summary>
      <p className="mt-2 max-w-prose">{warning}</p>
      <ActionForm action={action} submitLabel="Yes, delete it for good" pendingLabel="Deleting…" />
    </details>
  );
}
