# DIGI-TEC Staff Admin

Internal web app for DIGI-TEC front-desk staff to log completed services in a
daily batch and for managers to run the loyalty rewards program. Connects
directly to the existing `digitec-loyalty` Supabase project — this app does
not own or migrate the schema.

Stack: Next.js (App Router) + `@supabase/supabase-js` / `@supabase/ssr` +
Tailwind. Next.js 16 renamed `middleware.ts` to `src/proxy.ts` — that's not a
typo, it's the current file convention.

## Setup

```bash
npm install
cp .env.local.example .env.local   # already pre-filled with the project's public keys
npm run dev
```

Open http://localhost:3000 — you'll land on `/login`.

`.env.local` only needs the two `NEXT_PUBLIC_*` values (URL + publishable
key). Nothing in this app currently needs the service role key; leave it
unset unless a future server route requires bypassing RLS.

### Staff accounts

There's no self-signup screen. Staff accounts are provisioned out-of-band —
create a Supabase Auth user (dashboard, or Auth admin API) and add a matching
row to `staff_users` with `role` set to `entry` or `manager` and
`auth_user_id` pointing at the new auth user. A logged-in user with no
matching `staff_users` row sees a clear "not authorized" screen instead of a
broken app.

Two test accounts (`manager.test@digitecme.com`, `entry.test@digitecme.com`)
were created directly in the live project to verify this app end-to-end —
credentials were shared with the requester out of band, not committed here.
Delete both the `auth.users` rows and their `staff_users` rows once you're
done verifying, or rotate the passwords if you want to keep them around.

## Screens

- **Service Entry** (`/entry`, default landing page) — the priority screen.
  Search-as-you-type customer lookup (or **Scan code** to select a customer
  by their loyalty QR instead of typing — see below), inline
  add-customer / add-vehicle, service fields, submit. After insert it reads
  back the actual `loyalty_transactions` "earn" row and the customer's
  `loyalty_accounts` balance from the database (never computed client-side)
  and shows them in a success banner, then resets the form and refocuses the
  search box for the next entry.
- **Customers** (`/customers`) — search, view vehicles, full service history,
  loyalty balance/tier. Read-only for everyone (no edit affordances at all,
  which also happens to match `entry`'s read-only requirement).
- **Rewards** (`/rewards`, manager-only, redirects `entry` staff to
  `/entry`) — rewards catalog CRUD, redemption fulfill/cancel, and a manual
  point-adjustment tool (see limitation below).

## Assumptions and deviations from spec

- **`BACKEND.md` location.** It wasn't in an obviously-named backend repo —
  it's at `digitecback/BACKEND.md` on branch
  `claude/digitec-loyalty-backend-ur32zu` of `hash4444/digitecapp` (main
  branch there is empty; the file also moved folders — `digitecback/` — in a
  later commit on that branch). Worth relocating somewhere more discoverable
  for the next person.
- **Vehicle is required to log a service.** The schema allows
  `service_records.vehicle_id` to be null, but the UI requires picking or
  adding a vehicle before submit — a service with no associated vehicle
  didn't seem like a real workflow for a car-service loyalty program.
- **`service_type` is free text with autocomplete suggestions**, not a fixed
  enum — the schema has no check constraint on it, so the UI doesn't invent
  one either. A `<datalist>` offers common service names but staff can type
  anything.
- **No edit/delete UI for customers or vehicles.** BACKEND.md explicitly
  calls this out as unpoliced by RLS (default-deny, no update/delete
  policies exist), so no UI was built for it either.

### Manual point adjustments — previously flagged, now fixed

An earlier revision of this app flagged that manual point adjustments wrote
an audit-trail row to `loyalty_transactions` but had no way to actually move
`loyalty_accounts.points_balance` (no trigger, no RLS write path). The
backend has since shipped `public.adjust_loyalty_points(p_customer_id,
p_points, p_note)` — a `SECURITY DEFINER` RPC that checks the caller is a
manager, inserts the audit row, and atomically updates the balance (rejecting
the call if it would go negative). `/rewards` → Point adjustment now calls
`supabase.rpc('adjust_loyalty_points', ...)` instead of a raw insert, and the
balance shown updates immediately after a successful call. Verified directly
against the live project with RLS enforced as both roles: an `entry`-role
call is rejected with `Only managers may adjust loyalty points`; a
`manager`-role call moved a real balance (372 → 377 in a rolled-back test).

The backend's own `BACKEND.md` (see below) also notes the old
`loyalty_transactions_insert_manager_adjustment` policy — the original raw
insert path — is still live and un-revoked; that's a backend cleanup item,
not something this app's code can fix.

## Scan-to-select (QR)

Service Entry has a **Scan code** button next to the customer search field.
It opens the device camera, decodes a QR, strips the documented `DIGITEC:`
prefix, and looks up the remaining code against `customers.loyalty_code` —
landing on the exact same customer-selected state as picking a name from
search results (same vehicle/service steps follow). A non-DIGI-TEC code or
one with no matching customer shows an inline error with a "Scan again"
link; camera permission denial or no camera falls back to a message and the
existing search field, without blocking the rest of the entry flow.

**Library: [`qr-scanner`](https://github.com/nimiq/qr-scanner) v1.4.2.** This
app is Next.js (App Router), not Expo/React Native, so a web-based scanner
was the right call, not `expo-camera`. `qr-scanner` was chosen over
`@zxing/browser` / `html5-qrcode` because it prefers the browser's native
`BarcodeDetector` API when available and only loads its ~16 kB worker-based
decoder as a fallback, needs no extra bundler configuration (its worker is a
plain relative dynamic `import()`, which Turbopack code-splits automatically
— confirmed in `next build` output), and exposes both continuous
camera-stream scanning and a static `scanImage()` for one-shot decodes,
which is also what made it easy to test outside a live camera (below).

**Schema drift found, not introduced.** `customers.loyalty_code` (`text`,
`unique`, indexed) exists live in the project and is populated for all
seeded customers, but as of this app's last check it is **not** mentioned in
`BACKEND.md` and has no migration file — same category of drift BACKEND.md
already documents for a few other objects (`private.normalized_phone`, two
undocumented insert policies). Confirmed empirically rather than by
documentation: the column, its `UNIQUE` constraint, and its column grants to
`authenticated` (no restriction, governed by the same `customers` SELECT
policy already used for name/phone search) were all inspected directly, and
its real seeded value for Ahmed Al Maktoum (`8055201B`) round-tripped
correctly through a real generated QR image. Worth backfilling into
`BACKEND.md`/a migration so it isn't lost on the next `supabase db reset`.

**Testing performed** (same sandbox network restriction as the rest of this
README applies — this session's egress policy blocks a live browser from
reaching `*.supabase.co`, so camera+lookup couldn't be exercised together in
one live click-through):

- Generated a real QR image encoding `DIGITEC:8055201B` (Ahmed Al Maktoum's
  actual live `loyalty_code`) and decoded it with this app's exact
  `qr-scanner` build in a headless browser — decoded string matched byte for
  byte, and prefix-stripping produced `8055201B`.
- Ran the exact post-decode lookup query (`select id, name, phone, email
  from customers where loyalty_code = '8055201B'`) as the real `entry` test
  staff member with RLS enforced — returned Ahmed's row, matching what
  `onCustomerFound` would receive.
- Ran the same query with a well-formed but non-existent code — zero rows,
  confirming the "No customer matches this code" path.
- Confirmed `QrScanner.start()` actually rejects (rather than hanging or
  throwing uncaught) when no camera is available, in a headless browser with
  no fake video device configured — the exact condition the app's
  `cameraError` fallback catches.
- `npm run build` (Turbopack) — confirms the scanner's worker bundles into
  its own chunk without extra config.

## Testing performed

This session's sandbox network policy blocks direct HTTPS to
`*.supabase.co` (confirmed via the egress proxy's status endpoint — only the
Supabase MCP connector can reach the project from here, not a real browser
or `curl`), so a literal click-through browser test against the deployed app
wasn't possible in this environment. `npm run build`, `tsc --noEmit`, and
`eslint` all pass, and the login page / proxy redirects were confirmed
working locally up to the network boundary.

In place of the browser test, the full flow was verified with **real,
RLS-enforced SQL against the live project** — logged in as the actual
`entry` test staff member (by setting the same `request.jwt.claims` /
`role=authenticated` context PostgREST sets for a real session), not as a
superuser:

- Inserted a real `service_records` row (Oil Change, AED 100, entered by the
  `entry` test user) for the seeded customer Ahmed Al Maktoum — succeeded
  under RLS.
- `award_loyalty_points()` fired and created a `loyalty_transactions` "earn"
  row for 10 points (`floor(100/10)`), and `loyalty_accounts.points_balance`
  went from 312 → 322 — read back under the same `entry`-role RLS context,
  exactly as the app's success banner does.
- Confirmed `entry` staff are blocked by RLS from inserting
  `loyalty_transactions` adjustments and from inserting `rewards` (both
  correctly raise `42501`), and that `entry` cannot update
  `redemptions.status` (update silently affects 0 rows).
- Confirmed a `manager` can insert into `rewards`, can update
  `redemptions.status` to `fulfilled`, and can insert a
  `loyalty_transactions` adjustment row — with the balance-not-updated gap
  above confirmed in the same test.

That Oil Change test service record (and its resulting loyalty transaction)
was left in the project as evidence of the real insert; delete it if you
want the seed data back to its original state.
