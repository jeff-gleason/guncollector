import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";
import { ValueChart, type ChartPoint } from "@/components/value-chart";
import { money, plural } from "@/lib/format";
import { signedUrls } from "@/lib/photos";
import { requireUser } from "@/lib/supabase/server";
import type { Collection, CurrentValue, Gun } from "@/lib/types";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Collection" };

type Row = Pick<Gun, "id" | "make" | "model" | "serial_number" | "caliber" | "condition"> & {
  gun_photos: { thumb_path: string }[];
};

export default async function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!isUuid(id)) notFound();
  const [collectionResult, gunsResult, history] = await Promise.all([
    supabase.from("collections").select("id, name, belongs_to, notes").eq("id", id).maybeSingle<Collection>(),
    supabase
      .from("guns")
      .select("id, make, model, serial_number, caliber, condition, gun_photos(thumb_path)")
      .eq("collection_id", id)
      .eq("gun_photos.is_cover", true)
      .order("make")
      .order("model")
      .overrideTypes<Row[], { merge: false }>(),
    supabase.rpc("collection_value_history", { p_collection_id: id }),
  ]);
  const failed = collectionResult.error ?? gunsResult.error ?? history.error;
  if (failed) throw new Error(failed.message);
  const collection = collectionResult.data;
  if (!collection) notFound();

  const guns = gunsResult.data!;
  const [valuesResult, thumbs] = await Promise.all([
    supabase
      .from("gun_current_values")
      .select("gun_id, mid, guns!inner(collection_id)")
      .eq("guns.collection_id", id)
      .overrideTypes<Pick<CurrentValue, "gun_id" | "mid">[], { merge: false }>(),
    signedUrls(supabase, guns.flatMap((gun) => gun.gun_photos.map((photo) => photo.thumb_path))),
  ]);
  if (valuesResult.error) throw new Error(valuesResult.error.message);
  const valueOf = new Map(valuesResult.data!.map((v) => [v.gun_id, v.mid]));
  const total = [...valueOf.values()].reduce((sum, mid) => sum + mid, 0);
  const points: ChartPoint[] = history.data!.map(
    (day: { observed_on: string; total: number; guns_valued: number }) => ({
      date: day.observed_on,
      value: day.total,
      detail: `${plural(day.guns_valued, "gun")} valued`,
    }),
  );

  return (
    <Shell
      title={collection.name}
      crumbs={[{ href: "/", label: "Collections" }]}
      actions={
        <>
          <Link href={`/collections/${id}/edit`} className="btn">
            Edit collection
          </Link>
          <Link href={`/collections/${id}/guns/new`} className="btn btn-primary">
            Add a gun
          </Link>
        </>
      }
    >
      {(collection.belongs_to || collection.notes) && (
        <div className="-mt-3 mb-6 max-w-prose">
          {collection.belongs_to && <p className="text-muted">Belongs to {collection.belongs_to}</p>}
          {collection.notes && <p className="mt-2 whitespace-pre-line break-words">{collection.notes}</p>}
        </div>
      )}

      {points.length > 0 && (
        <section aria-label="Collection value" className="mb-8 rounded-lg border border-line bg-surface p-4 sm:p-6">
          <p className="text-5xl font-semibold">{money(total)}</p>
          <p className="mb-6 mt-1 text-muted">
            Latest known value of {valueOf.size} of {plural(guns.length, "gun")}
          </p>
          <ValueChart points={points} label="Collection value over time" />
        </section>
      )}

      {guns.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center">
          <h2 className="text-2xl">No guns here yet</h2>
          <p className="mt-2 text-muted">Add the first one with just a make and model. The rest can wait.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {guns.map((gun) => {
            const thumb = thumbs.get(gun.gun_photos[0]?.thumb_path);
            const value = valueOf.get(gun.id);
            return (
              <li key={gun.id}>
                <Link href={`/guns/${gun.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-bg">
                  <span className="grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded bg-bg text-xs text-muted">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element -- private signed URL
                      <img src={thumb} alt="" className="size-full object-cover" />
                    ) : (
                      "No photo"
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-lg font-semibold">
                      {gun.make} {gun.model}
                    </span>
                    <span className="flex flex-wrap gap-x-4 text-muted">
                      {gun.caliber && <span>{gun.caliber}</span>}
                      {gun.condition && <span>{gun.condition}</span>}
                      {gun.serial_number && <span className="break-all">SN {gun.serial_number}</span>}
                    </span>
                  </span>
                  <span className="shrink-0 text-lg tabular-nums">
                    {value === undefined ? <span className="text-base text-muted">No value</span> : money(value)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Shell>
  );
}
