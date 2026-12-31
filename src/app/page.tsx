import Link from "next/link";
import { Shell } from "@/components/shell";
import { ValueChart, type ChartPoint } from "@/components/value-chart";
import { money, plural } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";
import type { Collection, CurrentValue } from "@/lib/types";

export default async function Home() {
  const { supabase } = await requireUser();
  const [collections, guns, values, history] = await Promise.all([
    supabase.from("collections").select("id, name, belongs_to, notes").order("created_at"),
    supabase.from("guns").select("id, collection_id"),
    supabase.from("gun_current_values").select("gun_id, mid"),
    supabase.rpc("collection_value_history"),
  ]);
  const failed = collections.error ?? guns.error ?? values.error ?? history.error;
  if (failed) throw new Error(failed.message);

  const rows = collections.data as Collection[];
  const valueOf = new Map((values.data as CurrentValue[]).map((v) => [v.gun_id, v.mid]));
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
      title="Collections"
      actions={
        <Link href="/collections/new" className="btn btn-primary">
          New collection
        </Link>
      }
    >
      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center">
          <h2 className="text-2xl">Start your first collection</h2>
          <p className="mx-auto mt-2 max-w-prose text-muted">
            Make one for yourself, then one for each person whose guns you look after.
          </p>
        </div>
      ) : (
        <>
          {points.length > 0 && (
            <section aria-label="Total value" className="mb-8 rounded-lg border border-line bg-surface p-4 sm:p-6">
              <p className="text-5xl font-semibold">{money(total)}</p>
              <p className="mb-6 mt-1 text-muted">
                Latest known value of {valueOf.size} of {plural(guns.data!.length, "gun")}
              </p>
              <ValueChart points={points} label="Total value over time" />
            </section>
          )}
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {rows.map((collection) => {
              const ids = guns.data!.filter((g) => g.collection_id === collection.id).map((g) => g.id);
              const valued = ids.filter((id) => valueOf.has(id));
              return (
                <li key={collection.id}>
                  <Link
                    href={`/collections/${collection.id}`}
                    className="flex items-center justify-between gap-4 px-4 py-4 hover:bg-bg sm:px-6"
                  >
                    <span className="min-w-0">
                      <span className="block break-words text-lg font-semibold">{collection.name}</span>
                      <span className="block text-muted">
                        {collection.belongs_to && `${collection.belongs_to}, `}
                        {plural(ids.length, "gun")}
                      </span>
                    </span>
                    <span className="shrink-0 text-lg tabular-nums">
                      {valued.length > 0 ? (
                        money(valued.reduce((sum, id) => sum + valueOf.get(id)!, 0))
                      ) : (
                        <span className="text-base text-muted">No values yet</span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Shell>
  );
}
