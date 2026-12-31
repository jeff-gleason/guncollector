export const GUN_TYPES = ["Handgun", "Rifle", "Shotgun", "Muzzleloader", "Other"] as const;
export const CONDITIONS = ["New", "Excellent", "Very good", "Good", "Fair", "Poor"] as const;

export type Collection = {
  id: string;
  name: string;
  belongs_to: string | null;
  notes: string | null;
};

export type ScanStatus = "running" | "ok" | "no_estimate" | "error";

export type Gun = {
  id: string;
  collection_id: string;
  make: string;
  model: string;
  serial_number: string | null;
  gun_type: string | null;
  caliber: string | null;
  condition: string | null;
  year_made: number | null;
  barrel_length: string | null;
  finish: string | null;
  acquired_on: string | null;
  acquired_from: string | null;
  purchase_price: number | null;
  storage_location: string | null;
  notes: string | null;
  track_value: boolean;
  last_scanned_at: string | null;
  last_scan_status: ScanStatus | null;
  last_scan_message: string | null;
};

export type Valuation = {
  id: string;
  gun_id: string;
  source: string;
  source_label: string | null;
  basis: "manual" | "sold" | "asking";
  low: number | null;
  mid: number;
  high: number | null;
  condition: string | null;
  sample_size: number | null;
  source_urls: string[];
  note: string | null;
  observed_on: string;
};

export type CurrentValue = Pick<
  Valuation,
  "gun_id" | "low" | "mid" | "high" | "basis" | "source" | "source_label" | "observed_on"
>;

export type FormState = { error?: string; ok?: string } | null;
