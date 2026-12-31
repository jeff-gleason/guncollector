import { Field, TextAreaField } from "./fields";
import type { Collection } from "@/lib/types";

export function CollectionFields({ collection }: { collection?: Collection }) {
  return (
    <div className="grid max-w-xl gap-4">
      <Field label="Collection name" name="name" required maxLength={120} defaultValue={collection?.name} />
      <Field
        label="Belongs to"
        name="belongs_to"
        maxLength={120}
        defaultValue={collection?.belongs_to ?? ""}
        hint="Whose guns these are, such as you, your dad or your brother."
      />
      <TextAreaField label="Notes" name="notes" defaultValue={collection?.notes} />
    </div>
  );
}
