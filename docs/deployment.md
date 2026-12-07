# Deployment (staging)

Amana runs in demo mode only. There is no production deployment; one needs your explicit approval,
a separate Supabase project and licensed partners (ADR-0009, docs/security-review.md).

## What exists

| Piece | Value |
| --- | --- |
| Supabase | `Amana-Staging` (`hcfldvhovckozwtiixpy`), eu-west-1. All migrations in `supabase/migrations` are applied; the schema matches the repository exactly (functions, indexes, triggers, tables, policies). |
| Vercel project | `amana-staging` in the `mafindijr-2502's projects` team, linked to `ahmad-khalifah/Amana`. Node 22, functions in `dub1` (Dublin, next to the database). |
| Access | Vercel Authentication is on: only members of the Vercel team can open deployments. |
| Environment variables | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `APP_MODE=demo`; `NEXT_PUBLIC_APP_ENV=preview` for previews and `staging` for the project's main slot; `NEXT_PUBLIC_SITE_URL=https://amana-staging.vercel.app` for the main slot. |

### How deployments happen

- Every pull request branch gets a **preview deployment** against Amana-Staging, behind Vercel
  Authentication.
- Builds for the project's **production slot** (`main`, the `amana-staging.vercel.app` address) are
  skipped by the project's "Ignored Build Step" until you approve them. Although this slot serves the
  staging database in demo mode, Vercel calls it "production", so it waits for your decision.
  To allow it, clear Project Settings → Git → Ignored Build Step, then redeploy `main`.

## Steps only you can do

1. **Server secret.** In Supabase → Project Settings → API Keys, copy the **secret** key. In Vercel
   → amana-staging → Settings → Environment Variables, add `SUPABASE_SECRET_KEY` for Preview (and
   Production if you approve that slot), type **Sensitive**. Redeploy. Without it, sign-up works but
   finishing onboarding, demo deposits, exchanges and card payments fail.
2. **Auth URLs.** Supabase → Authentication → URL Configuration: Site URL
   `https://amana-staging.vercel.app`; Redirect URLs `https://amana-staging.vercel.app/**` and
   `https://amana-staging-*-mafindijr-2502s-projects.vercel.app/**` (previews).
3. **Email.** Supabase's built-in email only reaches members of the Supabase organisation, and only a
   few messages an hour. For testers, add custom SMTP (Authentication → Emails → SMTP settings).
4. **MFA and passwords.** Authentication → Multi-Factor: TOTP enabled. Authentication → Policies:
   minimum 10 characters with upper case, lower case and digits (matches `supabase/config.jsonc`), and
   leaked-password protection on if your plan has it.
5. **First super admin** (docs/setup.md, section 2, step 7).
6. **Testers outside the Vercel team.** Either invite them to the team, or create a shareable link
   (Deployment Protection → Shareable Links), or turn Vercel Authentication off for this project.

## Checking a deployment

```bash
pnpm check && pnpm test:db:plain                   # before merging
curl -sI https://<deployment-url>/welcome            # 401 from Vercel Authentication is expected
```

Signed-in smoke test on staging: sign up, confirm the email, finish onboarding, add demo money,
exchange to riyal, get a virtual card, open Profile → Help and support, and send a message.

## Status on 7 December 2026

- Preview deployment of the Phase 8 code built and is serving (Vercel Authentication on): pages
  render with the demo banner, signed-out visits to `/support` redirect to sign-in, the security
  headers including the Content-Security-Policy are present, and there are no runtime errors.
- The production-slot build from `main` was cancelled and is held by the Ignored Build Step until
  you approve it.
- GitHub Actions had an outage while PRs #12 to #14 merged. Once it recovered, the browser journey
  found two test problems (the phone number moved to Personal details, and the demo banner is also a
  status message); both were fixed in PR #15, and all three CI jobs (app, database, journey) pass.
