import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "gun-photos";
const LINK_SECONDS = 60 * 60;

/** Short-lived links to private photo files, keyed by path. */
export async function signedUrls(supabase: SupabaseClient, paths: string[]) {
  if (paths.length === 0) return new Map<string, string>();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS);
  if (error) {
    console.error("Could not sign photo links", error);
    return new Map<string, string>();
  }
  return new Map(data.flatMap(({ path, signedUrl }) => (path && signedUrl ? [[path, signedUrl]] : [])));
}

/** Removes files whose rows are already gone. A leftover file stays private. */
export async function removeFiles(supabase: SupabaseClient, paths: string[]) {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await supabase.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    if (error) console.error("Could not remove photo files", error);
  }
}
