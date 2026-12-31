import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { SCAN_COLUMNS, scanGun, type ScannableGun } from "@/lib/values/scan";
import { enabledSources } from "@/lib/values/sources";

export const maxDuration = 300;

const DAY_MS = 86_400_000;
const GUNS_PER_RUN = 3;

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Runs daily and scans the few guns that are due, so the cost stays spread out. */
export async function GET(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (enabledSources().length === 0) return Response.json({ skipped: "No value source is turned on" });

  const intervalDays = Math.max(1, Number(process.env.VALUE_SCAN_INTERVAL_DAYS) || 30);
  const due = new Date(Date.now() - intervalDays * DAY_MS).toISOString();
  const retry = new Date(Date.now() - DAY_MS / 2).toISOString();

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("guns")
    .select(SCAN_COLUMNS)
    .eq("track_value", true)
    .or(
      `last_scanned_at.is.null,last_scanned_at.lt.${due},` +
        `and(last_scan_status.in.(error,running),last_scanned_at.lt.${retry})`,
    )
    .order("last_scanned_at", { ascending: true, nullsFirst: true })
    .limit(GUNS_PER_RUN)
    .overrideTypes<ScannableGun[], { merge: false }>();
  if (error) {
    console.error("Could not load guns to scan", error);
    return Response.json({ error: "Could not load guns" }, { status: 500 });
  }

  const results = await Promise.allSettled(data.map((gun) => scanGun(supabase, gun)));
  const statuses = results.map((r) => (r.status === "fulfilled" ? r.value.status : "error"));
  return Response.json({ scanned: statuses.length, statuses });
}
