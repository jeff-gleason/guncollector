import type { Metadata } from "next";
import { CollectionFields } from "@/components/collection-form";
import { ActionForm } from "@/components/form";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/supabase/server";
import { createCollection } from "../actions";

export const metadata: Metadata = { title: "New collection" };

export default async function NewCollectionPage() {
  await requireUser();
  return (
    <Shell title="New collection" crumbs={[{ href: "/", label: "Collections" }]}>
      <ActionForm action={createCollection} submitLabel="Create collection">
        <CollectionFields />
      </ActionForm>
    </Shell>
  );
}
