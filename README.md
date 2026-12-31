# Gun Collector

A private web app for keeping records of gun collections: make, model, serial number, notes, photos, and what each gun is worth over time. One account can manage several collections, such as your own and those of family members.

Built with Next.js on Vercel and Supabase (database, sign-in and photo storage).

## This repository may be public

Never commit real serial numbers, photos, addresses or keys. Real records live only in Supabase.

## How access works

- Every table and photo file is limited to the account that owns the collection, using Postgres row level security. `tests/access.test.ts` checks this.
- Only emails in `private.allowed_emails` can create an account. Add one in the Supabase SQL editor:

  ```sql
  insert into private.allowed_emails values ('name@example.com');
  ```

- Photos are shrunk in the browser before upload, which also removes hidden data such as GPS location.

## How values work

Each value is a dated entry, so history builds up. The newest entry counts as the current value, whether you typed it or a scan found it.

Web scans are off until `ANTHROPIC_API_KEY` is set. A daily job then scans up to three guns that are due, each about every 30 days. A scan searches the web for matching prices, ignores any price whose page did not come back from the search, and takes the median. It needs at least three sold prices, or failing that three asking prices, and otherwise records nothing. Only make, model, type, caliber, year and condition are sent.

GunBroker and Rock Island Auction prohibit scraping, so scans skip them. New sources go in `src/lib/values/sources.ts`.

## Run it locally

Needs Node 22 and Docker.

```bash
npm install
npx supabase start          # applies supabase/migrations
cp .env.example .env.local  # fill in the URL and keys it prints
npm run dev
```

## Checks

```bash
npm run lint && npm run typecheck && npm test
```

`npm run test:db` runs the access tests against local Supabase. Set `TEST_SUPABASE_PUBLISHABLE_KEY` and `TEST_SUPABASE_SECRET_KEY` first, and add `alice@example.com` and `mallory@example.com` to `private.allowed_emails`.

## Deploy

1. Import the repository in Vercel.
2. Set the variables listed in `.env.example`. `CRON_SECRET` is any long random string.
3. In Supabase, under Authentication, then URL Configuration, set the Site URL to the Vercel address and add `https://<that address>/**` as a redirect URL. Email links don't work without it.
