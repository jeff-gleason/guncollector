"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { collectionSchema, firstError } from "@/lib/forms";
import { removeFiles } from "@/lib/photos";
import { requireUser } from "@/lib/supabase/server";
import type { FormState } from "@/lib/types";

const FAILED = { error: "Couldn't save that. Check your connection, then try again." };

export async function createCollection(_: FormState, data: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const parsed = collectionSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { data: row, error } = await supabase.from("collections").insert(parsed.data).select("id").single();
  if (error) {
    console.error("Create collection failed", error);
    return FAILED;
  }
  revalidatePath("/", "layout");
  redirect(`/collections/${row.id}`);
}

export async function updateCollection(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const parsed = collectionSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { error } = await supabase.from("collections").update(parsed.data).eq("id", id).select("id").single();
  if (error) {
    console.error("Update collection failed", error);
    return FAILED;
  }
  revalidatePath("/", "layout");
  redirect(`/collections/${id}`);
}

export async function deleteCollection(id: string): Promise<FormState> {
  const { supabase } = await requireUser();
  const { data: photos, error: photosError } = await supabase
    .from("gun_photos")
    .select("path, thumb_path, guns!inner(collection_id)")
    .eq("guns.collection_id", id);
  const { error } = photosError
    ? { error: photosError }
    : await supabase.from("collections").delete().eq("id", id).select("id").single();
  if (error) {
    console.error("Delete collection failed", error);
    return { error: "Couldn't delete the collection. Try again." };
  }
  await removeFiles(supabase, photos!.flatMap((photo) => [photo.path, photo.thumb_path]));
  revalidatePath("/", "layout");
  redirect("/");
}
