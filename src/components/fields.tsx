import type { InputHTMLAttributes } from "react";

type Common = { label: string; name: string; hint?: string; className?: string };

function Wrap({ label, hint, className = "", children }: Omit<Common, "name"> & { children: React.ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function Field({
  label,
  hint,
  className,
  ...input
}: Common & Omit<InputHTMLAttributes<HTMLInputElement>, "name">) {
  return (
    <Wrap label={label} hint={hint} className={className}>
      <input {...input} className="field" />
    </Wrap>
  );
}

export function SelectField({
  label,
  hint,
  className,
  name,
  options,
  defaultValue,
  emptyLabel,
}: Common & {
  options: readonly (string | { value: string; label: string })[];
  defaultValue?: string | null;
  emptyLabel?: string;
}) {
  return (
    <Wrap label={label} hint={hint} className={className}>
      <select name={name} defaultValue={defaultValue ?? ""} className="field">
        {emptyLabel && <option value="">{emptyLabel}</option>}
        {options.map((option) => {
          const { value, label: text } =
            typeof option === "string" ? { value: option, label: option } : option;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </Wrap>
  );
}

export function TextAreaField({
  label,
  hint,
  className,
  name,
  defaultValue,
  rows = 4,
}: Common & { defaultValue?: string | null; rows?: number }) {
  return (
    <Wrap label={label} hint={hint} className={className}>
      <textarea name={name} rows={rows} defaultValue={defaultValue ?? ""} className="field" />
    </Wrap>
  );
}
