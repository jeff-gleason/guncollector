import { Field, SelectField, TextAreaField } from "./fields";
import { CONDITIONS, GUN_TYPES, type Collection, type Gun } from "@/lib/types";

export function GunFields({
  gun,
  collections,
  collectionId,
}: {
  gun?: Gun;
  collections: Pick<Collection, "id" | "name">[];
  collectionId: string;
}) {
  return (
    <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
      <Field label="Make" name="make" required maxLength={120} defaultValue={gun?.make} autoFocus={!gun} />
      <Field label="Model" name="model" required maxLength={160} defaultValue={gun?.model} />
      <Field
        label="Serial number"
        name="serial_number"
        maxLength={120}
        defaultValue={gun?.serial_number ?? ""}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
      />
      <Field label="Caliber or gauge" name="caliber" maxLength={80} defaultValue={gun?.caliber ?? ""} />
      <SelectField label="Type" name="gun_type" options={GUN_TYPES} emptyLabel="Not set" defaultValue={gun?.gun_type} />
      <SelectField
        label="Condition"
        name="condition"
        options={CONDITIONS}
        emptyLabel="Not set"
        defaultValue={gun?.condition}
      />
      <Field label="Year made" name="year_made" inputMode="numeric" defaultValue={gun?.year_made ?? ""} />
      <Field label="Barrel length" name="barrel_length" maxLength={40} defaultValue={gun?.barrel_length ?? ""} />
      <Field label="Finish" name="finish" maxLength={120} defaultValue={gun?.finish ?? ""} />
      <Field
        label="Where it's kept"
        name="storage_location"
        maxLength={160}
        defaultValue={gun?.storage_location ?? ""}
      />
      <Field label="Date acquired" name="acquired_on" type="date" defaultValue={gun?.acquired_on ?? ""} />
      <Field
        label="Acquired from"
        name="acquired_from"
        maxLength={160}
        defaultValue={gun?.acquired_from ?? ""}
      />
      <Field
        label="Price paid"
        name="purchase_price"
        inputMode="decimal"
        defaultValue={gun?.purchase_price ?? ""}
        hint="In US dollars. Leave empty if it was a gift or you don't know."
      />
      <SelectField
        label="Collection"
        name="collection_id"
        options={collections.map(({ id, name }) => ({ value: id, label: name }))}
        defaultValue={gun?.collection_id ?? collectionId}
      />
      <TextAreaField label="Notes" name="notes" defaultValue={gun?.notes} className="sm:col-span-2" />
      <label className="flex min-h-11 items-start gap-3 sm:col-span-2">
        <input
          type="checkbox"
          name="track_value"
          defaultChecked={gun?.track_value ?? true}
          className="mt-1 size-5 accent-accent"
        />
        <span>
          <span className="block font-medium">Include in web value scans</span>
          <span className="block text-sm text-muted">
            Only make, model, type, caliber, year and condition are sent. Never the serial number.
          </span>
        </span>
      </label>
    </div>
  );
}
