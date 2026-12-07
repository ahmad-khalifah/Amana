# Security review (Phase 8)

Date: 7 December 2026. Scope: the repository at the end of Phase 8 and the Amana-Staging Supabase
project (`hcfldvhovckozwtiixpy`). Amana is in demo mode: no real money, cards or identity data.
This review checks that the controls a live launch would rely on are already in place, and lists
what must happen before any real money moves.

## How the review was done

| Area | Method |
| --- | --- |
| Database access | Read every RLS policy, grant and `security definer` function; Supabase security and performance advisors on staging; pgTAP tests (10 files, 221 assertions) |
| Money integrity | Ledger tests (balanced journals, idempotency, immutability, overdraft, reversals), the 1,200-posting concurrency script, the admin overview's balance checks |
| Application | Where the service key is imported, how user ids reach service calls, server actions' input validation, redirects, error messages |
| Browser | Response headers, Content-Security-Policy with a browser probe for violations, cookie handling via `@supabase/ssr` |
| Dependencies | `pnpm audit --prod` (no known vulnerabilities on 7 Dec 2026) |
| Secrets | Repository search for keys and tokens; `.env*` files in git |
| Sensitive data | Schema search for card numbers, CVV, expiry, BVN, NIN |

## Findings and what was done

| # | Finding | Severity | Status |
| --- | --- | --- | --- |
| 1 | No Content-Security-Policy header (planned in Phase 2, not added) | Medium | **Fixed.** CSP limits scripts, styles, fonts, frames and forms to our origin and network calls to our origin and Supabase; `frame-ancestors 'none'`, `object-src 'none'`. Checked in a browser: no violations. Journey test asserts the headers. |
| 2 | `features/onboarding/actions.ts` used the service-key client directly, outside `src/services/**` (the user id came from the verified session, so not exploitable) | Low | **Fixed.** Moved to `services/onboarding`. An ESLint rule now rejects importing the service client or server secrets anywhere else. |
| 3 | Customers could insert support tickets and messages directly (RLS-checked, but no length or rate limits beyond constraints, and no audit) | Low | **Fixed in PR #12.** Writes go only through checked, rate-limited, audited functions; direct privileges revoked. |
| 4 | Four foreign keys without covering indexes on staff and author columns (advisor) | Info | **Fixed.** Indexes added. Keys to the five-row `currencies` table are left as they are. |
| 5 | Advisor: 34 `security definer` functions callable by signed-in users (29 before Phase 8, plus the five new customer functions) | Info | **Accepted, by design.** These are the API. Each checks `auth.uid()`, staff role plus MFA (`require_staff`), or ownership itself, and runs with `search_path = ''`. Customer-facing money moves go through service-only functions (`post_demo_deposit`, `execute_exchange`, `post_demo_card_payment`), not callable by `authenticated` (tested in `01_schema`). |
| 6 | Advisor: `current_terms_version()` callable without signing in | Info | **Accepted.** Returns only the public terms version string. |
| 7 | Advisor: RLS enabled with no policies on the five `ledger` tables | Info | **Accepted, by design.** The `ledger` schema is not exposed and has no grants; customers read it only through `get_my_*` functions. |
| 8 | Advisor: several permissive SELECT policies on one table (own + staff) | Info (performance) | **Accepted** at demo scale. Merge into one policy per table if query plans show it matters. |
| 9 | Advisor: unused indexes | Info | **Accepted.** Staging has little traffic; review again with real usage. |

## Controls confirmed

- **Authentication**: Supabase Auth with email confirmation; server code verifies tokens with
  `getClaims()` and never trusts `getSession()`. Passwords: 10+ characters, mixed case and a digit.
  Changing the password asks for the current one. "Sign out on all devices" revokes every session.
- **Authorisation**: RLS on all 23 tables; customers see only their own rows (tested for
  profiles, wallets, transactions, cards, tickets, preferences). Staff need a role **and** an MFA
  (aal2) session, enforced in the database, not only in pages. Customers get a 404 for `/admin`.
- **Money**: integer minor units only; every journal balances or is rejected; ledger rows can
  never be updated or deleted; idempotency keys stop double posting; reversals are new journals;
  `live_postings_enabled` is false and live postings are refused by the database.
- **Service key**: only in `src/services/**` and `src/lib/supabase/admin.ts`, always with a user id
  from the verified session. Now enforced by ESLint.
- **Audit**: staff views, reversals, rate and fee changes, role changes, ticket changes, customer
  preference, phone and password changes all write to `audit_logs`, which customers cannot read.
- **Sensitive data**: no column exists for card numbers, CVVs, expiry dates, BVN or NIN (tested).
  Demo cards show four random digits marked fictional.
- **Errors**: database error text never reaches the browser; known codes map to translated
  messages, everything else to a generic message.
- **Headers**: HSTS, CSP, `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, permissions
  policy, no `X-Powered-By`.

## Residual risks and actions before real money

These do not block the demo or staging. Each must be closed before `live_postings_enabled` is
turned on or any production launch.

1. **Inline scripts are allowed by the CSP.** A nonce-based policy needs every page rendered per
   request, which turns off the static page shells. Revisit when Next.js supports hashes for its
   inline scripts, or accept dynamic rendering for production.
2. **Hosted Auth settings** are configured in the Supabase dashboard, not in this repository:
   site URL and redirect URLs for staging, email templates, TOTP MFA enabled, leaked-password
   protection, and Auth rate limits. Check them on every hosted project.
3. **Translations** in Hausa, Yorùbá, Igbo and Arabic are drafts. Financial and legal text must be
   professionally reviewed; the test suite blocks a production release until then.
4. **No licensed partners.** Real deposits, FX, card issuing and identity checks need regulated
   partners and their own security reviews (PCI DSS for cards, NDPA 2023 for personal data).
5. **No independent penetration test** has been done. Commission one before launch.
6. **Monitoring**: add error tracking and alerts on the admin overview's ledger checks
   (balance mismatches, unbalanced journals) before real use.
7. **Staff accounts**: the first super admin is created by SQL (docs/setup.md). Keep the list of
   staff short and review `audit_logs` regularly.
