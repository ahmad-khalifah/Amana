# ADR-0014: Profile settings and the support centre

Status: accepted (Phase 8)

## Context

Spec 4.9 asks for personal information, language, contact details, security and password
management, notification and privacy preferences, terms, and account support. Spec 4.10 asks for
a support centre with common questions, contact support, transaction issue reports, account help
and general enquiries. Phase 1 let customers insert support tickets and messages directly under RLS.

## Decision

- **Preferences** live in `public.user_preferences` (one optional row per customer; no row means
  the defaults). Customers read their row through RLS and change it only with
  `update_my_preferences`, which writes an audit entry.
- **Notifications**: transaction and security notices are always on. Card updates and support
  replies can be switched off; a `before insert` trigger on `notifications` skips those two types
  when the customer has turned them off. Card notices come from a trigger on `card_events`.
- **Contact details**: only the phone number changes in the app (`update_my_phone`, audited).
  Name and country follow the identity step and the email is the sign-in, so changing them goes
  through support.
- **Security**: changing the password asks for the current one first (re-authentication), then
  `auth.updateUser`. "Sign out on all devices" uses a global sign-out. Both record a security
  notification and an audit entry through `record_security_event`.
- **Hide balances** replaces amounts on the home and wallet screens with dots and an
  accessible "Balance hidden" label. It never changes any amount anywhere else.
- **Support tickets** are opened and answered only through `create_support_ticket` and
  `reply_to_my_ticket`. They check ownership, lengths, that a linked transaction is the
  customer's own, and rate limits (five new tickets a day, thirty messages an hour), and write the
  audit trail. Customers' direct insert and update privileges on the support tables are revoked and
  the unused insert and update policies are dropped. A customer reply reopens a ticket that was
  waiting on them or resolved. Staff appear to customers as "Amana support", never by name.
- New text is in two new namespaces, `settings` and `support`, in all five languages. The four
  translations are drafts awaiting professional review, like the rest.

## Consequences

- Every customer write in these areas goes through a checked, audited function.
- Closing an account is a support request, not a self-service delete: the ledger is append-only
  and records may need to be kept, so staff handle it case by case.
- No email or SMS is sent for notifications in the demo; the screens say so.
