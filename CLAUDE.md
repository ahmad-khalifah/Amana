# Working on Amana

Read `AGENTS.md` (Next.js 16 notes) and `docs/adr/` before changing architecture.

## Non-negotiables
- Demo mode only. Never present simulated balances, rates, cards or identity checks as real.
- Money is `bigint` minor units. Never use JavaScript numbers or floats for amounts or rates.
- Ledger entries are written only by `ledger.post_transaction()` through the operation functions. Never update or delete ledger rows; corrections are reversing journals.
- The service (secret) key is used only in `src/services/**` and `src/lib/supabase/admin.ts`, with a user id taken from `requireUser()`, never from request input.
- Every new table in `public` gets RLS enabled and explicit policies in the same migration.
- All interface text goes through translation keys in all five languages. Use logical Tailwind classes (`ms-`, `pe-`, `start-`); the linter rejects physical ones.
- Never store card numbers, CVVs, expiry dates, BVN or NIN.

## Ask first
- Any migration that changes or removes existing data or columns.
- Applying migrations to any hosted Supabase project.
- Production deployment, merging pull requests, or changing `live_postings_enabled`.
- Major architectural changes: write the proposal as an ADR and wait for approval.

## Before you finish
`pnpm check` and `pnpm test:db` (or `pnpm test:db:plain`) must pass. Report failures; do not hide them.
