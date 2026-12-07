# ADR-0001: Stack and versions

Status: Accepted · Date: 2026-12-07

Use the stack in the specification, at the stable versions current on 7 December 2026:

| Layer | Package | Version |
| --- | --- | --- |
| Framework | next | 16.5.0 (App Router, `cacheComponents` on) |
| UI runtime | react | 19.3.1 |
| Language | typescript | 5.9 (strict, target ES2022 for BigInt) |
| Styling | tailwindcss | 4.3 |
| Database client | @supabase/supabase-js / @supabase/ssr | 2.120 / 0.12 |
| Database tooling | supabase CLI | 3.5 (`supabase/config.jsonc`) |
| i18n | next-intl | 4.16 |
| Validation | zod | 4.6 |
| Tests | vitest / @playwright/test / pgTAP | 5.1 / 1.65 / 1.3 |

Next.js 16 renamed `middleware.ts` to `proxy.ts`; this repo uses `src/proxy.ts`.
shadcn/ui is added in Phase 2 with the design system, not before.
