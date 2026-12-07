# ADR-0003: Inter for Latin script, Readex Pro for Arabic

Status: Accepted (decision 2) · Date: 2026-12-07

Readex Pro has no glyphs for the Hausa letters ɓ ɗ ƙ ƴ, so Hausa text would fall back mid-word. Inter covers English, Hausa, Yoruba and Igbo; Readex Pro covers Arabic and English marketing headlines.
`globals.css` switches `--font-sans` on `:lang(ar)`. Fonts are loaded with `next/font` in Phase 2.
