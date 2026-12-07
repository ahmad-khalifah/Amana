# ADR-0010: Design system built from shadcn/ui conventions

Status: Accepted (Phase 2) · Date: 2026-12-07

* **Components** live in `src/components/ui` and follow shadcn/ui conventions (Radix primitives,
  `class-variance-authority`, `cn()`), written by hand so the repository owns every line.
  Brand components (`Logo`, `MoneyAmount`, `StatusBadge`, `LanguageSwitcher`, `DemoBanner`) live in
  `src/components/brand`; the signed-in layout (`AppShell`, `PageHeader`) in `src/components/layout`.
* **Tokens**: brand colours plus semantic tokens (`background`, `surface`, `primary`, `accent`,
  `danger`...) in `src/app/globals.css`. Components use semantic tokens only, so a dark theme later
  means changing values, not components.
* **Fonts** are self-hosted variable fonts from Fontsource (`Inter Variable`, `Readex Pro Variable`):
  no request to Google at build or run time, and the browser downloads only the scripts a page uses.
* **Money** is always rendered by `MoneyAmount`: exact formatting from integers, tabular figures,
  isolated as a left-to-right run so amounts never scramble inside Arabic text.
* **Statuses** always pair colour with an icon and a translated word.
* **Accessibility**: 44px minimum touch targets (checked in Playwright), visible focus ring,
  `Field` wires label, hint and error with `aria-describedby`/`aria-invalid`, dialogs trap focus.
* **Navigation**: bottom tab bar on phones, side rail from 768px; the gold dot marks the active tab.
* **Reference page**: `/design-system`, available outside production only.
* **Tests**: Vitest + Testing Library for components; Playwright against a production build in
  Google Chrome (channel `chrome`) on phone and desktop sizes, in English, Hausa and Arabic.
