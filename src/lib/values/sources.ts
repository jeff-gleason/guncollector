import "server-only";
import type { Estimate } from "./estimate";
import { webSearchSource } from "./web-search";

/**
 * Everything a source is ever told about a gun. Serial numbers, names, photos
 * and notes are left out on purpose: they must not leave the database.
 */
export type GunDescription = {
  make: string;
  model: string;
  gun_type: string | null;
  caliber: string | null;
  condition: string | null;
  year_made: number | null;
};

export type SourceResult =
  | { status: "ok"; estimate: Estimate; note: string }
  | { status: "no_estimate"; reason: string };

export type ValueSource = {
  id: string;
  label: string;
  isEnabled: () => boolean;
  estimate: (gun: GunDescription) => Promise<SourceResult>;
};

// Add a source here, such as GunBroker once they approve API access.
// Do not scrape GunBroker or Rock Island Auction: their terms prohibit it.
const sources: ValueSource[] = [webSearchSource];

export const enabledSources = () => sources.filter((source) => source.isEnabled());
