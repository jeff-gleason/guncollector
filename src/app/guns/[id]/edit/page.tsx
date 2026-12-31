import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteSection } from "@/components/delete-section";
import { ActionForm } from "@/components/form";
import { GunFields } from "@/components/gun-form";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/supabase/server";
import type { Gun } from "@/lib/types";
import { isUuid } from "@/lib/uuid";
import { deleteGun, updateGun } from "../actions";

export const metadata: Metadata = { title: "Edit gun" };

export default async function EditGunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!isUuid(id)) notFound();
  const [{ data: gun, error }, { data: collections, error: collectionsError }] = await Promise.all([
    supabase.from("guns").select("*").eq("id", id).maybeSingle<Gun>(),
    supabase.from("collections").select("id, name").order("created_at"),
  ]);
  const failed = error ?? collectionsError;
  if (failed) throw new Error(failed.message);
  if (!gun) notFound();
  const name = `${gun.make} ${gun.model}`;

  return (
    <Shell
      title="Edit gun"
      crumbs={[
        { href: "/", label: "Collections" },
        { href: `/guns/${id}`, label: name },
      ]}
    >
      <ActionForm action={updateGun.bind(null, id)} submitLabel="Save changes">
        <GunFields gun={gun} collections={collections!} collectionId={gun.collection_id} />
      </ActionForm>
      <DeleteSection
        label="Delete this gun"
        warning={`This deletes the ${name} with its photos and value history. It can't be undone.`}
        action={deleteGun.bind(null, id)}
      />
    </Shell>
  );
}
