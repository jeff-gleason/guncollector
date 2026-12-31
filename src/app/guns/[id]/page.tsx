import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Field, TextAreaField } from "@/components/fields";
import { ActionForm } from "@/components/form";
import { Photos, type Photo } from "@/components/photos";
import { Shell } from "@/components/shell";
import { TodayField } from "@/components/today-field";
import { ValueChart } from "@/components/value-chart";
import { money, shortDate, signedMoney } from "@/lib/format";
import { signedUrls } from "@/lib/photos";
import { requireUser } from "@/lib/supabase/server";
import type { Gun, Valuation } from "@/lib/types";
import { isUuid } from "@/lib/uuid";
import { enabledSources } from "@/lib/values/sources";
import { addValuation, deleteValuation, scanNow } from "./actions";

export const metadata: Metadata = { title: "Gun" };
// "Scan now" searches the web, which can take a few minutes.
export const maxDuration = 300;

const BASIS = { manual: "Entered by hand", sold: "Sold prices", asking: "Asking prices" };

const hostOf = (url: string) => {
  try {
    const { protocol, hostname } = new URL(url);
    return /^https?:$/.test(protocol) ? hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
};

export default async function GunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId } = await requireUser();
  if (!isUuid(id)) notFound();
  const [gunResult, photosResult, valuesResult] = await Promise.all([
    supabase.from("guns").select("*, collections(name)").eq("id", id).maybeSingle<Gun & { collections: { name: string } }>(),
    supabase.from("gun_photos").select("id, path, thumb_path, is_cover").eq("gun_id", id).order("created_at"),
    supabase
      .from("gun_valuations")
      .select("*")
      .eq("gun_id", id)
      .order("observed_on", { ascending: false })
      .order("created_at", { ascending: false })
      .overrideTypes<Valuation[], { merge: false }>(),
  ]);
  const failed = gunResult.error ?? photosResult.error ?? valuesResult.error;
  if (failed) throw new Error(failed.message);
  const gun = gunResult.data;
  if (!gun) notFound();

  const links = await signedUrls(supabase, photosResult.data!.flatMap((p) => [p.path, p.thumb_path]));
  const photos: Photo[] = photosResult.data!.map((p) => ({
    id: p.id,
    is_cover: p.is_cover,
    url: links.get(p.path) ?? "",
    thumbUrl: links.get(p.thumb_path) ?? "",
  }));
  const values = valuesResult.data!;
  const latest = values[0];
  const name = `${gun.make} ${gun.model}`;
  const scanning = enabledSources().length > 0;
  const facts = [
    ["Serial number", gun.serial_number],
    ["Type", gun.gun_type],
    ["Caliber or gauge", gun.caliber],
    ["Condition", gun.condition],
    ["Year made", gun.year_made],
    ["Barrel length", gun.barrel_length],
    ["Finish", gun.finish],
    ["Where it's kept", gun.storage_location],
    ["Date acquired", gun.acquired_on && shortDate(gun.acquired_on)],
    ["Acquired from", gun.acquired_from],
    ["Price paid", gun.purchase_price != null && money(gun.purchase_price)],
  ].filter(([, value]) => value);

  return (
    <Shell
      title={name}
      crumbs={[
        { href: "/", label: "Collections" },
        { href: `/collections/${gun.collection_id}`, label: gun.collections.name },
      ]}
      actions={
        <Link href={`/guns/${id}/edit`} className="btn">
          Edit gun
        </Link>
      }
    >
      <div className="grid gap-8 md:grid-cols-2">
        <Photos gunId={id} userId={userId} name={name} photos={photos} />
        <section aria-label="Details">
          {facts.length > 0 ? (
            <dl className="divide-y divide-line border-y border-line">
              {facts.map(([label, value]) => (
                <div key={String(label)} className="flex justify-between gap-6 py-2">
                  <dt className="text-muted">{label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-muted">Only the make and model are filled in so far.</p>
          )}
          {gun.notes && <p className="mt-4 whitespace-pre-line break-words">{gun.notes}</p>}
        </section>
      </div>

      <section aria-labelledby="value-heading" className="mt-12">
        <h2 id="value-heading" className="mb-4 text-3xl">
          Value
        </h2>
        {latest ? (
          <div className="rounded-lg border border-line bg-surface p-4 sm:p-6">
            <p className="text-5xl font-semibold">{money(latest.mid)}</p>
            <p className="mb-6 mt-1 text-muted">
              {BASIS[latest.basis]}, {shortDate(latest.observed_on)}
              {gun.purchase_price != null && `. ${signedMoney(latest.mid - gun.purchase_price)} against the price paid`}
            </p>
            <ValueChart
              label="Value over time"
              paid={gun.purchase_price}
              points={values.toReversed().map((v) => ({
                date: v.observed_on,
                value: v.mid,
                low: v.low,
                high: v.high,
                detail: BASIS[v.basis].toLowerCase(),
              }))}
            />
          </div>
        ) : (
          <p className="text-muted">No values yet. Add one below to start the history.</p>
        )}

        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="mb-4 text-2xl">Add a value</h2>
            <ActionForm key={values.length} action={addValuation.bind(null, id)} submitLabel="Add value">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Amount" name="mid" inputMode="decimal" required />
                <TodayField label="Date" name="observed_on" />
                <Field
                  label="Where it came from"
                  name="source_label"
                  maxLength={160}
                  className="col-span-2"
                  hint="Such as an appraisal, a gun shop quote or a price guide."
                />
                <TextAreaField label="Note" name="note" rows={2} className="col-span-2" />
              </div>
            </ActionForm>
          </div>
          <div>
            <h2 className="mb-4 text-2xl">Web value scan</h2>
            {!scanning ? (
              <p className="text-muted">Scanning isn&apos;t turned on yet. Values you enter by hand are tracked either way.</p>
            ) : (
              <>
                <p className="text-muted">
                  {gun.track_value
                    ? "Searches the web for matching prices on a schedule. These are estimates, not appraisals."
                    : "This gun is left out of scheduled scans. You can still scan it once."}
                </p>
                {gun.last_scanned_at && (
                  <p className="mt-2">
                    Last scan {shortDate(gun.last_scanned_at)}
                    {gun.last_scan_message && `: ${gun.last_scan_message}`}
                  </p>
                )}
                <ActionForm
                  action={scanNow.bind(null, id)}
                  submitLabel="Scan now"
                  pendingLabel="Searching, this can take a few minutes…"
                />
              </>
            )}
          </div>
        </div>

        {values.length > 0 && (
          <>
            <h2 className="mb-2 mt-10 text-2xl">History</h2>
            <ul className="divide-y divide-line border-y border-line">
              {values.map((v) => {
                const hosts = v.source_urls.flatMap((url) => {
                  const host = hostOf(url);
                  return host ? [{ url, host }] : [];
                });
                return (
                  <li key={v.id} className="py-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="text-lg font-semibold tabular-nums">
                        {money(v.mid)}
                        {v.low != null && v.high != null && (
                          <span className="ml-2 text-base font-normal text-muted">
                            {money(v.low)} to {money(v.high)}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-muted">{shortDate(v.observed_on)}</span>
                    </div>
                    <p className="text-muted">
                      {v.source_label ?? BASIS[v.basis]}
                      {v.sample_size != null && `, from ${v.sample_size} ${v.basis} prices`}
                    </p>
                    {v.note && <p className="mt-1 max-w-prose whitespace-pre-line break-words">{v.note}</p>}
                    {hosts.length > 0 && (
                      <p className="mt-1 flex flex-wrap gap-x-4">
                        {hosts.map(({ url, host }) => (
                          <a key={url} href={url} target="_blank" rel="noreferrer nofollow" className="link">
                            {host}
                          </a>
                        ))}
                      </p>
                    )}
                    <details>
                      <summary className="w-fit py-1 text-sm text-muted">Remove</summary>
                      <form action={deleteValuation.bind(null, id, v.id)}>
                        <button className="btn btn-danger">Remove {money(v.mid)} from the history</button>
                      </form>
                    </details>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </Shell>
  );
}
