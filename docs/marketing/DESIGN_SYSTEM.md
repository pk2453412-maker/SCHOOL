# Marketing Design System (Phase 1)

## Scoping & Isolation Guarantee

The marketing visual language is scoped strictly to `.marketing-theme` inside [`marketing.css`](../../apps/web/src/features/marketing/styles/marketing.css) and mounted exclusively inside [`(marketing)/layout.tsx`](../../apps/web/src/app/(marketing)/layout.tsx).

- Existing `.erp-theme` variables inside `packages/ui/src/styles/tokens.css` remain completely unmodified.
- Multi-tenant school websites rendered under `apps/web/src/app/(sites)/sites/[schoolSlug]` continue compiling per-school theme tokens independently.
- Even when `.dark` is toggled on `<html>` during prior portal visits, `.dark .marketing-theme` enforces consistent warm editorial daylight grounding with deliberate dark editorial sections (`#161B22`) reserved specifically for Section 03 (School-Day Story), Section 13's provisioning card, and the Enterprise Footer.

## Architectural Primitives

- `.marketing-container`: Editorial container capped at `1440px` (`padding-inline: clamp(1.25rem, 3.5vw, 3.5rem)`).
- `.marketing-blueprint-grid`: Subtle `32px × 32px` technical drafting hairline grid applied to the Campus Hero and Platform Infrastructure sections.
- Flat, tactile planes delimited by `#DCDCD5` hairline rules rather than heavy drop shadows, neon accents, or pervasive glassmorphism.
