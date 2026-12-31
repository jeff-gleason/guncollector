import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createGun } from "@/app/guns/[id]/actions";
import { ActionForm } from "@/components/form";
import { GunFields } from "@/components/gun-form";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Add a gun" };

export default async function NewGunPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ added?: string }>;
}) {
  const [{ id }, { added }] = await Promise.all([params, searchParams]);
  const { supabase } = await requireUser();
  const { data: collections, error } = await supabase.from("collections").select("id, name").order("created_at");
  if (error) throw new Error(error.message);
  const collection = collections.find((c) => c.id === id);
  if (!collection) notFound();
  const { data: previous } =
    added && isUuid(added)
      ? await supabase.from("guns").select("id, make, model").eq("id", added).maybeSingle()
      : { data: null };

  return (
    <Shell
      title="Add a gun"
      crumbs={[
        { href: "/", label: "Collections" },
        { href: `/collections/${id}`, label: collection.name },
      ]}
    >
      {previous && (
        <p role="status" className="mb-6">
          Added{" "}
          <Link href={`/guns/${previous.id}`} className="link">
            {previous.make} {previous.model}
          </Link>
          . Enter the next one.
        </p>
      )}
      <ActionForm
        key={added}
        action={createGun}
        submitLabel="Save gun"
        secondary={{ label: "Save and add another", name: "then", value: "another" }}
      >
        <GunFields collections={collections} collectionId={id} />
      </ActionForm>
      <p className="mt-4 text-muted">You can add photos and values after saving.</p>
    </Shell>
  );
}
