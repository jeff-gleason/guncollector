import { z } from "zod";
import { CONDITIONS, GUN_TYPES } from "./types";

// Forms send "" for an empty field; the database stores null.
const blankToNull = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? null : value;

const text = (max: number) => z.preprocess(blankToNull, z.string().trim().max(max).nullable());
const required = (label: string, max: number) =>
  z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max);
const isDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};
const date = z.string().refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && isDate(value), {
  message: "Enter a valid date.",
});
const parseMoney = (value: unknown) =>
  typeof value === "string" ? Number(value.replace(/[$,\s]/g, "")) : value;
const amount = z
  .number({ error: "Enter a dollar amount, such as 850." })
  .min(0, "Amounts can't be negative.")
  .max(9_999_999_999, "That amount is too large.");

export const collectionSchema = z.object({
  name: required("Collection name", 120),
  belongs_to: text(120),
  notes: text(10_000),
});

export const gunSchema = z.object({
  collection_id: z.uuid("Pick a collection."),
  make: required("Make", 120),
  model: required("Model", 160),
  serial_number: text(120),
  gun_type: z.preprocess(blankToNull, z.enum(GUN_TYPES).nullable()),
  caliber: text(80),
  condition: z.preprocess(blankToNull, z.enum(CONDITIONS).nullable()),
  year_made: z.preprocess(
    (value) => (blankToNull(value) === null ? null : Number(value)),
    z
      .number({ error: "Year made must be a year, such as 1968." })
      .int("Year made must be a year, such as 1968.")
      .min(1500, "Year made must be 1500 or later.")
      .max(2200, "Year made is too far in the future.")
      .nullable(),
  ),
  barrel_length: text(40),
  finish: text(120),
  acquired_on: z.preprocess(blankToNull, date.nullable()),
  acquired_from: text(160),
  purchase_price: z.preprocess(
    (value) => (blankToNull(value) === null ? null : parseMoney(value)),
    amount.nullable(),
  ),
  storage_location: text(160),
  notes: text(10_000),
  track_value: z.preprocess((value) => value === "on", z.boolean()),
});

export const valuationSchema = z.object({
  mid: z.preprocess((value) => (blankToNull(value) === null ? undefined : parseMoney(value)), amount),
  observed_on: date,
  source_label: text(160),
  note: text(2000),
});

export function firstError(error: z.ZodError) {
  const issue = error.issues[0];
  if (issue.code === "too_big" && issue.origin === "string") {
    return `${String(issue.path[0]).replaceAll("_", " ")} is too long (${issue.maximum} characters at most).`;
  }
  return issue.message;
}
