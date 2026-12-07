# ADR-0006: Language in a cookie, rendered through an internal locale segment

Status: Accepted (made during Phase 1) · Date: 2026-12-07

The proposal kept language out of the URL. With `cacheComponents` on, reading a cookie in the root layout forces the whole page to be dynamic. next-intl's `localePrefix: "never"` solves both: the proxy reads `NEXT_LOCALE` (then `Accept-Language`) and rewrites internally to `/[locale]`, so each language is prerendered while URLs stay clean.
On sign-in (Phase 3) the cookie is set from `profiles.preferred_language`, so the choice follows the person across devices.
This is an implementation detail of the approved design, recorded here for review.
