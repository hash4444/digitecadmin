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
  Search-as-you-type customer lookup, inline add-customer / add-vehicle,
  service fields, submit. After insert it reads back the actual
  `loyalty_transactions` "earn" row and the customer's `loyalty_accounts`
  balance from the database (never computed client-side) and shows them in a
  success banner, then resets the form and refocuses the search box for the
  next entry.
- **Customers** (`/customers`) — search, view vehicles, full service history,
  loyalty balance/tier. Read-only for everyone (no edit affordances at all,
  which also happens to match `entry`'s read-only requirement).
- **Rewards** (`/rewards`, manager-only, redirects `entry` staff to
  `/entry`) — rewards catalog CRUD, redemption fulfill/cancel, and a manual
  point-adjustment tool (see limitation below).

## Assumptions and deviations from spec

- **`BACKEND.md` location.** It wasn't in an obviously-named backend repo —
  it turned up on branch `claude/digitec-loyalty-backend-ur32zu` of
  `hash4444/digitecapp` (main branch there is empty). Worth relocating
  somewhere more discoverable for the next person.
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

### Known backend limitation: manual point adjustments don't change the balance

This is the one item the task asked to be flagged rather than worked around.
BACKEND.md documents that managers can `INSERT` into `loyalty_transactions`
with `type='adjustment'` — and that's the only write path RLS grants for
this feature. But **`loyalty_accounts.points_balance` has no INSERT/UPDATE
policy for any role**, and no trigger fires on `loyalty_transactions` insert
(unlike `service_records` insert → `award_loyalty_points()`, or
`redemptions` insert → `process_redemption()`, which both maintain the
balance). I verified this directly against the live database with RLS
actually enforced (switching to the `authenticated` role and setting
`request.jwt.claims` to a real manager's JWT claims, matching what PostgREST
does at runtime):

```
insert into loyalty_transactions (customer_id, points, type, note)
values ('<ahmed>', 25, 'adjustment', 'test') -- succeeds
-- loyalty_accounts.points_balance for the same customer: unchanged before/after
```

So a manual adjustment, as currently permitted, writes an audit-trail row
but **does not** change what the customer's balance actually is anywhere in
the app (staff admin or otherwise). The `/rewards` → Point adjustment tab
still implements the insert (it's the only thing RLS allows), but shows a
persistent warning banner explaining the balance won't move, rather than
silently shipping a feature that looks like it works and doesn't. Fixing
this for real needs one of:

- a trigger on `loyalty_transactions` insert (for `type in ('adjustment')`)
  that also updates `loyalty_accounts.points_balance`, mirroring
  `award_loyalty_points()`, or
- a `SECURITY DEFINER` RPC (e.g. `adjust_loyalty_points(customer_id, delta,
  note)`) that does both writes atomically, called instead of the raw
  insert.

Either is a backend schema/migration change, which was out of scope for
this app to make unilaterally.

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
