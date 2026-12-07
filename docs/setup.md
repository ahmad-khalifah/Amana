# Development setup

## Prerequisites
- Node.js 22 LTS and pnpm (`corepack enable pnpm`)
- Docker Desktop (for the local Supabase stack)
- A GitHub account and the Amana Supabase organisation (see ADR-0009)

## 1. Local development

```bash
pnpm install
pnpm db:start          # starts Postgres, Auth, Studio and the email catcher in Docker
```

`db:start` prints the API URL, the publishable key and the secret key. Copy `.env.example` to
`.env.local` and paste them in. Then:

```bash
pnpm db:reset          # applies supabase/migrations/* and supabase/seed.sql
pnpm test:db           # pgTAP tests against the local stack
npx supabase db advisors --local   # Supabase security and performance checks
pnpm check             # lint + type-check + unit and component tests
pnpm build && pnpm test:e2e   # Playwright in Google Chrome (phone + desktop)
pnpm dev               # http://localhost:3000
```

Local auth emails (confirmation, password reset) appear in the email catcher whose URL
`db:start` prints. Email confirmation is required (`supabase/config.jsonc`), as is a 10-character
password with upper case, lower case and digits. Authenticator-app MFA is enabled for staff.

### Without Docker
`pnpm test:db:plain` runs the same migrations and pgTAP tests on a throwaway plain PostgreSQL
cluster, using `scripts/db/supabase-shim.sql` to stand in for Supabase's `auth` schema and roles.
It needs PostgreSQL 16+ binaries and pgTAP installed. `pnpm test:db:stress` runs the concurrency check.

## 2. Hosted Supabase (staging)

Do these steps yourself; they need your accounts.

1. Pause `connectly-staging` in the Connectly organisation (Project settings → Pause).
2. Create the **Amana** organisation, then a project named `amana-staging` in the region agreed with counsel.
3. Authentication → Providers → Email: enable "Confirm email"; minimum password length 10 with
   lower, upper and digits. Authentication → MFA: enable TOTP.
4. Authentication → URL Configuration: Site URL = the staging domain; add it to Redirect URLs.
5. Authentication → Email Templates: paste `supabase/templates/confirmation.html` into "Confirm signup"
   and `supabase/templates/recovery.html` into "Reset password" (they use `token_hash` links, ADR-0011).
   For real delivery, set up custom SMTP (Supabase's built-in sender is rate-limited).
6. Link and push **after the migration files are approved**:
   ```bash
   npx supabase login
   npx supabase link --project-ref <amana-staging ref>
   npx supabase db push            # applies supabase/migrations only, never seed.sql
   ```
7. Create the first super admin: sign up normally and confirm the email, then in the SQL editor
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'super_admin' from public.profiles where email = 'you@example.com';
   ```
   Open `/admin`: the first visit sets up an authenticator app (TOTP), and every later sign-in asks
   for its code. Further staff are added from **Admin → Staff**, which calls `public.grant_role()`
   and is audited.
8. Demo rates and fees are managed in **Admin → Exchange rates** (operations admins and super admins).
   `live_postings_enabled` is shown there read-only and is never changed from the admin area.

## 3. Vercel

The staging project already exists (`amana-staging`); see docs/deployment.md for its settings and
the steps still to do by hand. For a new project:

1. Import the GitHub repository; framework preset Next.js.
2. Environment variables per environment (Preview and Production separately):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`
   (mark Sensitive), `NEXT_PUBLIC_APP_ENV=staging` or `preview`, `APP_MODE=demo`, and
   `NEXT_PUBLIC_SITE_URL` (the public origin used in email links).
3. Set the function region to match the Supabase region.
4. Add Vercel Firewall rate-limit rules for `/api/*` money endpoints when they exist (Phase 4).

## 4. GitHub

Create a private repository named `amana`, push this folder, and protect `main` and `staging`
(pull request + passing checks required). `.github/workflows/ci.yml` runs lint, types, unit tests and
the pgTAP suite on every pull request.

## Known follow-ups
- Content-Security-Policy is in place (Phase 8); move to nonces or hashes for inline scripts before launch (docs/security-review.md).
- Dark theme: semantic tokens are ready; values not yet chosen.
- Phase 3: sync `NEXT_LOCALE` from `profiles.preferred_language` at sign-in.
- Phase 4: schedule `ledger.find_balance_mismatches()` nightly and alert on any row.
- Regenerate database types after each migration: `pnpm db:types`.
