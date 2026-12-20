# 04 — Library Desk Design System

Scoped exclusively under `.library-theme` (`apps/web/src/features/librarian-portal/librarian-portal.css`) so Student (`.student-theme`), Parent (`.parent-theme`), and School Admin themes remain completely unaffected.

## Palette & Surfaces

| Token | Light Mode | Dark Mode | Purpose |
|---|---|---|---|
| `--background` | `#f7f7f4` | `#101412` | Calm warm neutral / deep charcoal desk canvas |
| `--card` | `#ffffff` | `#161c19` | Flat bordered panels & KPI surfaces |
| `--library-sidebar-bg` | `#fcfcfa` | `#131815` | Quiet navigation rail |
| `--library-surface-subtle` | `#f2f4f1` | `#141a17` | Subtle hover tint on interactive metrics |
| `--primary` | `#1f5c43` | `#6ee7b7` | Forest green / deep teal Library Desk accent |
| `--accent` | `#e6f2ec` | `#1a2d24` | Soft sage active/avatar tint |
| `--foreground` | `#18221e` | `#eef2f0` | Primary ink |
| `--muted-foreground` | `#58665f` | `#9cb0a6` | Secondary metadata ink |
| `--border` | `#dfe4df` | `#26302b` | Crisp hairline borders (no heavy shadows) |
| `--success` | `#187a53` | `#34d399` | Returned / healthy states |
| `--warning` | `#a86414` | `#fbbf24` | Due today / ready reservations / condition alerts |
| `--destructive` | `#c4323f` | `#f87171` | Overdue / lost states |

## Typography & Layout Discipline
- Font stack: `var(--font-family-sans), "Noto Sans Devanagari", "Kohinoor Devanagari", system-ui, sans-serif` — clean English & Hindi rendering.
- Numeric discipline: `.tabular-nums` applied to KPI counters, accession numbers, dates, and today totals.
- Shell dimensions: `--library-sidebar-width: 252px`, `--library-sidebar-collapsed: 68px`, `--library-header-height: 58px`, main content max width `1360px`.
- Motion: `@media (prefers-reduced-motion: reduce)` suppresses transitions and animations.
- Anti-clutter rules:
  - Zero gradient hero banners, zero floating decorative cards, zero fake book covers, zero cards-inside-cards.
  - Flat bordered surfaces (`box-shadow: 0 1px 2px rgba(24, 34, 30, 0.04)` in light mode, `none` in dark mode).
  - Error states in `LibraryMetric` never show a misleading `0`; they render `"Unavailable"` with a `Retry` button.
