import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Gun, ScanStatus } from "@/lib/types";
import { enabledSources, type GunDescription } from "./sources";

export const SCAN_COLUMNS = "id, make, model, gun_type, caliber, condition, year_made";
export type ScannableGun = GunDescription & Pick<Gun, "id">;

const COOLDOWN_MS = 10 * 60_000;

/**
 * Marks the gun as being scanned, and returns false if someone else got there
 * within the cooldown. Doing it in one update stops two paid scans at once.
 */
async function claim(supabase: SupabaseClient, gunId: string) {
  const cutoff = new Date(Date.now() - COOLDOWN_MS).toISOString();
  const { data, error } = await supabase
    .from("guns")
    .update({
      last_scanned_at: new Date().toISOString(),
      last_scan_status: "running",
      last_scan_message: null,
    })
    .eq("id", gunId)
    .or(`last_scanned_at.is.null,last_scanned_at.lt.${cutoff}`)
    .select("id");
  if (error) throw error;
  return data.length === 1;
}

export async function scanGun(
  supabase: SupabaseClient,
  gun: ScannableGun,
): Promise<{ status: ScanStatus | "skipped"; message: string }> {
  const sources = enabledSources();
  if (sources.length === 0) return { status: "skipped", message: "Value scanning is not turned on yet." };
  if (!(await claim(supabase, gun.id))) {
    return { status: "skipped", message: "This gun was scanned in the last 10 minutes." };
  }

  // Rebuilt field by field so nothing private can ride along to a source.
  const description: GunDescription = {
    make: gun.make,
    model: gun.model,
    gun_type: gun.gun_type,
    caliber: gun.caliber,
    condition: gun.condition,
    year_made: gun.year_made,
  };

  let status: ScanStatus = "no_estimate";
  let message = "No source had enough matching prices.";
  for (const source of sources) {
    try {
      const result = await source.estimate(description);
      if (result.status === "no_estimate") {
        if (status !== "ok") message = result.reason;
        continue;
      }
      const { basis, low, mid, high, sampleSize, sourceUrls } = result.estimate;
      const { error } = await supabase.from("gun_valuations").insert({
        gun_id: gun.id,
        source: source.id,
        source_label: source.label,
        basis,
        low,
        mid,
        high,
        condition: gun.condition,
        sample_size: sampleSize,
        source_urls: sourceUrls,
        note: result.note,
      });
      if (error) throw error;
      status = "ok";
      message = `Found ${sampleSize} ${basis} prices.`;
    } catch (error) {
      console.error(`Value scan failed for source ${source.id}`, error);
      if (status !== "ok") {
        status = "error";
        message = "The scan hit an error. It will be retried.";
      }
    }
  }

  const { error } = await supabase
    .from("guns")
    .update({ last_scan_status: status, last_scan_message: message })
    .eq("id", gun.id);
  if (error) throw error;
  return { status, message };
}
