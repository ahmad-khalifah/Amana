# ADR-0007: Private ledger schema, integer money, balance projection

Status: Accepted (decisions 5 and 6) · Date: 2026-12-07

* Ledger tables live in the `ledger` schema, which the Data API does not expose. Customers read through `get_my_*` functions scoped to `auth.uid()`.
* Money is `bigint` minor units; rates are `numeric(24,12)`; TypeScript uses `BigInt`. No floats.
* `ledger.post_transaction()` is the only writer. It enforces idempotency (including under concurrent retries), live-mode lock, per-user rate limit, balance per currency, account mode and status, row locks in account order, non-negative customer balances and an audit row, in one database transaction.
* Balances are a projection updated in that transaction. `ledger.find_balance_mismatches()` and `ledger.find_unbalanced_journals()` prove it; schedule them nightly from Phase 4.
* Entries and audit logs are append-only (revoked privileges plus triggers). Corrections are reversing journals.
* Exchanges round the destination amount down to the minor unit; percentage fees round down. The database computes quotes; `src/services/fx/quote.ts` mirrors the maths and unit tests pin both to the same example.
