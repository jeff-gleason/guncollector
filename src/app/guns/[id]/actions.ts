"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { firstError, gunSchema, valuationSchema } from "@/lib/forms";
import { removeFiles } from "@/lib/photos";
import { requireUser } from "@/lib/supabase/server";
import type { FormState } from "@/lib/types";
import { SCAN_COLUMNS, scanGun, type ScannableGun } from "@/lib/values/scan";

const FAILED = { error: "Couldn't save that. Check your connection, then try again." };

export async function createGun(_: FormState, data: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const parsed = gunSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { data: row, error } = await supabase.from("guns").insert(parsed.data).select("id").single();
  if (error) {
    console.error("Create gun failed", error);
    return FAILED;
  }
  revalidatePath("/", "layout");
  redirect(
    data.get("then") === "another"
      ? `/collections/${parsed.data.collection_id}/guns/new?added=${row.id}`
      : `/guns/${row.id}`,
  );
}

export async function updateGun(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const parsed = gunSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { error } = await supabase.from("guns").update(parsed.data).eq("id", id).select("id").single();
  if (error) {
    console.error("Update gun failed", error);
    return FAILED;
  }
  revalidatePath("/", "layout");
  redirect(`/guns/${id}`);
}

export async function deleteGun(id: string): Promise<FormState> {
  const { supabase } = await requireUser();
  const { data: photos, error: photosError } = await supabase
    .from("gun_photos")
    .select("path, thumb_path")
    .eq("gun_id", id);
  const { data: gun, error } = photosError
    ? { data: null, error: photosError }
    : await supabase.from("guns").delete().eq("id", id).select("collection_id").single();
  if (error) {
    console.error("Delete gun failed", error);
    return { error: "Couldn't delete the gun. Try again." };
  }
  await removeFiles(supabase, photos!.flatMap((photo) => [photo.path, photo.thumb_path]));
  revalidatePath("/", "layout");
  redirect(`/collections/${gun!.collection_id}`);
}

export async function addPhoto(gunId: string, path: string, thumbPath: string): Promise<FormState> {
  const { supabase } = await requireUser();
  const { count } = await supabase
    .from("gun_photos")
    .select("id", { count: "exact", head: true })
    .eq("gun_id", gunId)
    .eq("is_cover", true);
  const { error } = await supabase
    .from("gun_photos")
    .insert({ gun_id: gunId, path, thumb_path: thumbPath, is_cover: count === 0 });
  if (error) {
    console.error("Add photo failed", error);
    return { error: "Couldn't save the photo." };
  }
  revalidatePath("/", "layout");
  return null;
}

export async function setCoverPhoto(gunId: string, photoId: string): Promise<FormState> {
  const { supabase } = await requireUser();
  // The old cover goes first: the database allows only one per gun.
  const { error: clearError } = await supabase
    .from("gun_photos")
    .update({ is_cover: false })
    .eq("gun_id", gunId)
    .eq("is_cover", true);
  const { error } = clearError
    ? { error: clearError }
    : await supabase.from("gun_photos").update({ is_cover: true }).eq("gun_id", gunId).eq("id", photoId);
  if (error) {
    console.error("Set main photo failed", error);
    return { error: "Couldn't change the main photo. Try again." };
  }
  revalidatePath("/", "layout");
  return null;
}

export async function deletePhoto(gunId: string, photoId: string): Promise<FormState> {
  const { supabase } = await requireUser();
  const { data: photo, error } = await supabase
    .from("gun_photos")
    .delete()
    .eq("gun_id", gunId)
    .eq("id", photoId)
    .select("path, thumb_path, is_cover")
    .single();
  if (error) {
    console.error("Delete photo failed", error);
    return { error: "Couldn't delete the photo. Try again." };
  }
  await removeFiles(supabase, [photo.path, photo.thumb_path]);
  if (photo.is_cover) {
    const { data: next } = await supabase
      .from("gun_photos")
      .select("id")
      .eq("gun_id", gunId)
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (next) await supabase.from("gun_photos").update({ is_cover: true }).eq("id", next.id);
  }
  revalidatePath("/", "layout");
  return null;
}

export async function addValuation(gunId: string, _: FormState, data: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const parsed = valuationSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { error } = await supabase
    .from("gun_valuations")
    .insert({ ...parsed.data, gun_id: gunId, source: "manual", basis: "manual" });
  if (error) {
    console.error("Add value failed", error);
    return FAILED;
  }
  revalidatePath("/", "layout");
  return { ok: "Value added." };
}

export async function deleteValuation(gunId: string, valuationId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("gun_valuations").delete().eq("gun_id", gunId).eq("id", valuationId);
  if (error) throw new Error("Couldn't remove the value.");
  revalidatePath("/", "layout");
}

export async function scanNow(gunId: string): Promise<FormState> {
  const { supabase } = await requireUser();
  const { data: gun, error } = await supabase
    .from("guns")
    .select(SCAN_COLUMNS)
    .eq("id", gunId)
    .single<ScannableGun>();
  if (error) return { error: "Couldn't find that gun." };
  const result = await scanGun(supabase, gun).catch((cause) => {
    console.error("Scan failed", cause);
    return { status: "error" as const, message: "The scan hit an error. Try again later." };
  });
  revalidatePath("/", "layout");
  return result.status === "ok" ? { ok: result.message } : { error: result.message };
}
