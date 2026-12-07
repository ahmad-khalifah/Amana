# ADR-0011: Authentication and onboarding

Status: Accepted (Phase 3) · Date: 2026-12-07

* **Supabase Auth, email and password.** No custom password storage. Policy (10+ characters,
  upper, lower, digit) is enforced by Supabase (`supabase/config.jsonc`) and mirrored in Zod for
  instant feedback. Email confirmation is required before sign-in.
* **Email links use `token_hash`**, verified by `GET /auth/confirm`. Unlike the PKCE code flow,
  this works when the link is opened on a different device from the one used to sign up, which
  is common on phones. Destinations are fixed by link type (no `next` parameter), so the handler
  cannot become an open redirect. Templates live in `supabase/templates/` and must be pasted into
  the hosted project (Authentication → Email Templates).
* **No account enumeration.** Sign-up and password reset answer the same way whether or not the
  address is registered.
* **Onboarding order lives in the database.** `onboarding_status` changes only through the step
  functions (`onboarding_mark_email_verified`, `_save_personal_info`, `_submit_identity`,
  `_accept_terms`), each requiring the previous step. `complete_onboarding` is server-only: it
  opens the demo wallets and posts the one-off NGN 500,000.00 demo funding through the ledger.
  Pages also redirect to the right step, but that is convenience, not the control.
* **Identity is simulated.** The status is `simulated_pass`, never "verified"; no BVN or NIN is
  collected (spec 4.3).
* **Terms consent is versioned.** The accepted version must equal `app_settings.terms_version`;
  version and timestamp are stored on the profile and audited.
* **Phone numbers** are normalised to E.164 from the many ways Nigerians and Saudis type them,
  including Arabic-Indic digits. Collected, not verified (no SMS provider in the MVP).
* **Session-dependent screens render inside `<Suspense>`**, as `cacheComponents` requires, with
  skeleton fallbacks.
* **Tests.** pgTAP covers step order; Playwright covers pages, validation in Hausa and Arabic and
  access control; the CI `journey` job runs the full flow (sign-up, email link from the mail
  catcher, four steps, wallets, sign-out, sign-in, password reset) against local Supabase.
