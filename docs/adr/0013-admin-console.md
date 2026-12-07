# ADR-0013: Admin console

Status: accepted (Phase 7)

## Context
Spec section 5 asks for a separate administrative interface with role-based access enforced on the
server, recorded sensitive actions, and no service key in the browser. ADR-0004 placed it at
`/admin` in the same app, protected three times.

## Decision
- **Who gets in.** `requireRole()` checks the staff role first and the MFA level second, so a
  customer who opens `/admin` (or `/admin/mfa`) gets a plain 404 and is never told an admin area
  exists. Staff without an `aal2` session go to `/admin/mfa`, which enrols an authenticator app
  (TOTP) on first use and asks for a code afterwards.
- **What staff read.** Tables that already have staff RLS policies (profiles, wallets, cards,
  quotes, tickets, audit log for operations) are read directly with the staff member's own
  session. The ledger has no policies and is read only through `admin_*` security-definer
  functions, which call `private.require_staff()` (role plus `aal2`) before anything else.
- **What staff change.** Rates, fees, reversals, ticket updates, replies and role changes all go
  through database functions that re-check the role and MFA and write the audit row in the same
  transaction. The app never uses the service key for staff work.
- **Roles.** Support agents read everything except the audit log, and handle tickets. Operations
  admins also set demo rates and fees, reverse transactions (reason of 10+ characters, confirmed)
  and read the audit log. Super admins also manage staff. Nobody can switch on live postings from
  the admin area; it is shown read-only.
- **Viewing is recorded.** Opening a customer record or a transaction's ledger view writes
  `admin.customer_viewed` / `admin.transaction_viewed` to the audit log.
- **Support replies** notify the customer in the app (`notifications.support_reply`).
- The admin interface is translated like the rest of the app (five languages, `admin` namespace).

## Consequences
- The first super admin is created once with SQL (docs/setup.md); every later grant is audited.
- Before production the admin area moves to its own subdomain (ADR-0004) and staff sign-in should
  be restricted further (for example by network or SSO).
