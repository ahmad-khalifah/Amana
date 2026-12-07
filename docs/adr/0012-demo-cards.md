# ADR-0012: Demo cards

Status: accepted (Phase 6)

## Context
The spec asks for the card management experience (overview, type, status, masked number, expiry
placeholder, freeze and unfreeze, delivery status, card transaction history) with fictional data
only. Amana has no issuing partner, so no card may look like an issued payment credential, and no
card network may be named.

## Decision
- **What is stored.** `public.cards` keeps the type, status, four random display digits (`last4`)
  and `is_fictional = true`. There is no column for a card number, CVV or expiry date, and a
  database test fails if one appears. The interface shows `•••• •••• •••• 1234`, an expiry
  placeholder `••/••`, "Demo", and no network name or logo.
- **One open card per type** per customer (partial unique index).
- **Virtual cards** are active at once. **Physical cards** need a delivery address in Nigeria or
  Saudi Arabia and move through `requested → in_production → dispatched → delivered`, then the
  customer activates them. In demo mode the customer advances delivery with a clearly labelled
  "Demo" button; a real programme would advance on partner events instead.
- **Customer actions** (`request_demo_card`, `set_card_frozen`, `advance_demo_card_delivery`,
  `activate_card`) run as the signed-in customer and act only on `auth.uid()`'s cards. Each writes
  a `card_events` row and an audit log entry.
- **Payments** (`post_demo_card_payment`) are server-only (service role, session user id), debit
  the card's riyal wallet and credit the demo card settlement account through
  `ledger.post_transaction`. Frozen or inactive cards decline. Replays return the original
  payment. `ledger.card_transactions` links each payment to its card in the same database
  transaction; the merchant is one of five fictional demo merchants, stored as a key and shown in
  the reader's language.
- Cards spend from the riyal wallet because they are travel cards for Saudi Arabia.

## Consequences
- Adding an issuer later means filling `provider_reference`, setting `mode = 'live'` and
  `is_fictional = false`, and driving status from partner webhooks. The schema check
  `mode = 'live' or is_fictional` already prevents a demo card from being marked real.
- Whether a real card programme can hold riyal, pay Saudi merchants or withdraw at Saudi ATMs
  must be confirmed with the provider (spec section 10).
