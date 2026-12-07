# Amana

Cross-border money for African travellers, starting with Nigerians travelling to Saudi Arabia.

**Status: Phase 8 (testing, security review and staging), demo mode only.** Nothing in this repository moves real money.
Balances, exchange rates, cards and identity checks are simulated and labelled as such.

## What Phase 1 contains

| Area | Where |
| --- | --- |
| Database schema, double-entry ledger, posting function, RLS policies | `supabase/migrations/` |
| Demo seed (rate and fee only) | `supabase/seed.sql` |
| Database tests (pgTAP, 85 assertions) | `supabase/tests/database/` |
| Concurrency check (1,200 concurrent postings) | `scripts/db/stress-ledger.sh` |
| Money and FX maths (BigInt, no floats) | `src/lib/money/`, `src/services/fx/quote.ts` |
| Supabase clients (browser, server, service) | `src/lib/supabase/` |
| Server-side auth and role checks | `src/lib/auth/require.ts` |
| Money services (server-only) | `src/services/ledger/`, `src/services/fx/` |
| Provider interfaces and simulators | `src/services/providers/` |
| Five languages, right-to-left Arabic | `src/i18n/`, `src/translations/`, `src/proxy.ts` |
| Unit tests (65) | `tests/unit/` |
| Decision records | `docs/adr/` |
| Setup guide | `docs/setup.md` |

Phase 2 adds the design system: tokens, self-hosted fonts, components and the signed-in layout. Preview it at `/design-system` (not available in production). Customer screens start in Phase 3.

Phase 4 adds the dashboard, the naira and riyal wallet screens, demo deposits into the naira wallet, transaction history with currency and type filters, transaction receipts, and a notification for every posting. Riyal arrives only by exchange.

Phase 5 adds the naira to riyal exchange: a live estimate as you type, a binding quote from the database that holds the demo rate for a short time, confirmation with an idempotency key, and a receipt. Rates and fees are simulated.

Phase 6 adds demo cards: a virtual card that is ready at once, a physical card with a simulated delivery and activation, freeze and unfreeze, simulated payments from the riyal wallet at fictional merchants, and each card's transaction history. Cards show four random digits and an expiry placeholder; no card number, CVV or expiry date exists anywhere, and no card network is named. See ADR-0012.

Phase 7 adds the admin console at `/admin`: an overview with ledger integrity, customers, transactions with their ledger entries and reversals, wallets, cards, demo exchange rates and fees, support tickets, the audit log and staff roles. Staff need a role and an authenticator app (MFA); customers get a 404. See ADR-0013 and docs/setup.md for the first super admin.

Phase 8 completes the MVP: profile settings (personal details, phone change, password change, sign out on all devices, notification and privacy preferences including hidden balances, terms on record) and a support centre (common questions, transaction issue reports linked from receipts, account help, general enquiries and conversations with staff). It adds a security review with fixes (docs/security-review.md) and the staging deployment (docs/deployment.md). See ADR-0014.

## Quick start

```bash
pnpm install
cp .env.example .env.local      # fill in from `pnpm db:start`
pnpm db:start                   # local Supabase in Docker
pnpm db:reset                   # migrations + demo seed
pnpm test:db                    # pgTAP database tests
pnpm test                       # unit tests
pnpm dev
```

Full instructions, including hosted environments: [docs/setup.md](docs/setup.md).

## Rules for contributors (and for Claude)

See [CLAUDE.md](CLAUDE.md). In short: no real money, no secrets in code, no edits to ledger history,
and no destructive migration, production deployment or merge without explicit approval.
