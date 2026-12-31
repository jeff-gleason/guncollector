import { createClient } from "@supabase/supabase-js";
import { beforeAll, expect, it } from "vitest";

// Proves one account can't touch another's records. Needs a local Supabase:
// it creates accounts, so it refuses to run against anything else.
const url = process.env.TEST_SUPABASE_URL ?? "http://127.0.0.1:54321";
const publishable = process.env.TEST_SUPABASE_PUBLISHABLE_KEY!;
const secret = process.env.TEST_SUPABASE_SECRET_KEY!;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("Run these tests on a local Supabase only");

const options = { auth: { persistSession: false } };
const anon = createClient(url, publishable, options);
const alice = createClient(url, publishable, options);
const mallory = createClient(url, publishable, options);
const admin = createClient(url, secret, options);
const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" });

let aliceId: string, malloryId: string, collectionId: string, gunId: string, photoPath: string;

async function signIn(client: typeof alice, email: string) {
  const password = "correct horse battery";
  await client.auth.signUp({ email, password });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email}: ${error.message}. Add it to private.allowed_emails first.`);
  return data.user.id;
}

beforeAll(async () => {
  aliceId = await signIn(alice, "alice@example.com");
  malloryId = await signIn(mallory, "mallory@example.com");
  collectionId = (await alice.from("collections").insert({ name: "Alice" }).select("id").single()).data!.id;
  gunId = (
    await alice.from("guns").insert({ collection_id: collectionId, make: "Acme", model: "One" }).select("id").single()
  ).data!.id;
  await alice.from("gun_valuations").insert({ gun_id: gunId, source: "manual", basis: "manual", mid: 500 });
  photoPath = `${aliceId}/${gunId}/${crypto.randomUUID()}.jpg`;
  const { error } = await alice.storage.from("gun-photos").upload(photoPath, jpeg);
  if (error) throw error;
});

it("lets the owner read their own records", async () => {
  expect((await alice.from("guns").select("id").eq("id", gunId)).data).toHaveLength(1);
  expect((await alice.from("gun_current_values").select("mid").eq("gun_id", gunId)).data).toEqual([{ mid: 500 }]);
  expect((await alice.rpc("collection_value_history", { p_collection_id: collectionId })).data).toHaveLength(1);
});

it("hides them from another account and from signed-out visitors", async () => {
  for (const client of [mallory, anon]) {
    for (const table of ["collections", "guns", "gun_photos", "gun_valuations", "gun_current_values"]) {
      expect((await client.from(table).select("*")).data ?? []).toEqual([]);
    }
    expect((await client.rpc("collection_value_history", { p_collection_id: collectionId })).data ?? []).toEqual([]);
    expect((await client.storage.from("gun-photos").download(photoPath)).data).toBeNull();
    expect((await client.storage.from("gun-photos").createSignedUrl(photoPath, 60)).data).toBeNull();
  }
});

it("stops another account changing them", async () => {
  expect((await mallory.from("guns").update({ make: "Stolen" }).eq("id", gunId).select()).data).toEqual([]);
  expect((await mallory.from("collections").delete().eq("id", collectionId).select()).data).toEqual([]);
  expect((await mallory.from("guns").insert({ collection_id: collectionId, make: "x", model: "x" })).error).not.toBeNull();
  expect(
    (await mallory.from("gun_valuations").insert({ gun_id: gunId, source: "m", basis: "manual", mid: 1 })).error,
  ).not.toBeNull();
  const stolen = `${aliceId}/${gunId}/x.jpg`;
  expect((await mallory.storage.from("gun-photos").upload(stolen, jpeg)).error).not.toBeNull();
  await mallory.storage.from("gun-photos").remove([photoPath]);
  expect((await alice.storage.from("gun-photos").download(photoPath)).data).not.toBeNull();
});

it("stops an owner handing a collection to, or filing a gun with, someone else", async () => {
  expect((await alice.from("collections").update({ owner_id: malloryId }).eq("id", collectionId)).error).not.toBeNull();
  const theirs = (await mallory.from("collections").insert({ name: "Mallory" }).select("id").single()).data!.id;
  expect((await alice.from("guns").update({ collection_id: theirs }).eq("id", gunId)).error).not.toBeNull();
});

it("keeps value history append-only", async () => {
  expect((await alice.from("gun_valuations").update({ mid: 9 }).eq("gun_id", gunId)).error).not.toBeNull();
});

it("refuses accounts that aren't on the list", async () => {
  const email = `stranger-${Date.now()}@example.com`;
  expect((await anon.auth.signUp({ email, password: "correct horse battery" })).error).not.toBeNull();
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  expect(data.users.some((user) => user.email === email)).toBe(false);
});
