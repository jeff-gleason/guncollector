import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CollectionFields } from "@/components/collection-form";
import { DeleteSection } from "@/components/delete-section";
import { ActionForm } from "@/components/form";
import { Shell } from "@/components/shell";
import { plural } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";
import type { Collection } from "@/lib/types";
import { isUuid } from "@/lib/uuid";
import { deleteCollection, updateCollection } from "../../actions";

export const metadata: Metadata = { title: "Edit collection" };

export default async function EditCollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!isUuid(id)) notFound();
  const [{ data: collection, error }, { count }] = await Promise.all([
    supabase.from("collections").select("id, name, belongs_to, notes").eq("id", id).maybeSingle<Collection>(),
    supabase.from("guns").select("id", { count: "exact", head: true }).eq("collection_id", id),
  ]);
  if (error) throw new Error(error.message);
  if (!collection) notFound();

  return (
    <Shell
      title="Edit collection"
      crumbs={[
        { href: "/", label: "Collections" },
        { href: `/collections/${id}`, label: collection.name },
      ]}
    >
      <ActionForm action={updateCollection.bind(null, id)} submitLabel="Save changes">
        <CollectionFields collection={collection} />
      </ActionForm>
      <DeleteSection
        label="Delete this collection"
        warning={`This deletes ${collection.name} and the ${plural(count ?? 0, "gun")} in it, with all photos and value history. It can't be undone.`}
        action={deleteCollection.bind(null, id)}
      />
    </Shell>
  );
}
