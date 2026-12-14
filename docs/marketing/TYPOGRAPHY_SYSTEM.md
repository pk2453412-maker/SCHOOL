# Marketing Typography System

## Typeface Stack

Configured exclusively in [`(marketing)/layout.tsx`](../../apps/web/src/app/(marketing)/layout.tsx) using `next/font/google` with curated weights and `font-display: swap`:

1. **Display Headline (`--font-marketing-display`):** `Manrope` (weights `500`, `600`, `700`) — geometric clarity paired with tight negative display tracking (`-0.036em` hero, `-0.03em` sections).
2. **Editorial Serif Accent (`--font-marketing-serif`):** `Instrument Serif` (weight `400`, normal + italic) — reserved for selective editorial emphasis (*"classrooms."* and *"Educate."*).
3. **Body & UI Navigation (`--font-marketing-sans`):** `DM Sans` (weights `400`, `500`, `700`).

## Fluid Clamp Scale

- `.marketing-hero-h1`: `clamp(2.55rem, 4.9vw + 0.75rem, 6rem)` (`~40.8px` mobile to `96px` desktop, `0.98` line-height).
- `.marketing-section-h2`: `clamp(2rem, 3.3vw + 0.55rem, 4.35rem)` (`32px` mobile to `~69.6px` desktop, `1.04` line-height).
- `.marketing-h3`: `clamp(1.5rem, 1.8vw + 0.55rem, 2.5rem)` (`24px` to `40px`).
- `.marketing-editorial-quote`: `clamp(2.15rem, 3.1vw + 0.75rem, 3.75rem)`.
