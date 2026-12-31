import { describe, expect, it } from "vitest";
import { firstError, gunSchema, valuationSchema } from "./forms";

const base = {
  collection_id: "7f1c5a52-6a0e-4f5b-9b5e-0d7f0b0c1a11",
  make: "Acme",
  model: "Test",
  serial_number: "",
  gun_type: "",
  caliber: "",
  condition: "",
  year_made: "",
  barrel_length: "",
  finish: "",
  acquired_on: "",
  acquired_from: "",
  purchase_price: "",
  storage_location: "",
  notes: "",
};

const problem = (values: object) => {
  const result = gunSchema.safeParse({ ...base, ...values });
  return result.success ? null : firstError(result.error);
};

describe("gunSchema", () => {
  it("accepts just a make and model, storing blanks as null", () => {
    expect(gunSchema.parse(base)).toMatchObject({ serial_number: null, purchase_price: null, year_made: null, track_value: false });
  });
  it("reads money the way people type it", () => {
    expect(gunSchema.parse({ ...base, purchase_price: "$1,250.50" }).purchase_price).toBe(1250.5);
  });
  it("explains what is wrong", () => {
    expect(problem({ make: "  " })).toBe("Make is required.");
    expect(problem({ purchase_price: "lots" })).toBe("Enter a dollar amount, such as 850.");
    expect(problem({ year_made: "old" })).toBe("Year made must be a year, such as 1968.");
    expect(problem({ acquired_on: "2026-02-31" })).toBe("Enter a valid date.");
  });
});

describe("valuationSchema", () => {
  const value = { mid: "", observed_on: "2026-01-02", source_label: "", note: "" };
  it("needs an amount", () => {
    expect(valuationSchema.safeParse(value).success).toBe(false);
    expect(valuationSchema.parse({ ...value, mid: "900" }).mid).toBe(900);
  });
});
