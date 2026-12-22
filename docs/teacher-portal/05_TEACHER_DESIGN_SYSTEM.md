# 05 — Teacher Design System Alignment

The Teacher Web Portal (`teacher-theme` in `apps/web/src/features/teacher-portal/teacher-portal.css`) aligns directly with:
1. The shared Arclivo `.erp-theme` / `.dark .erp-theme` tokens (`packages/ui/src/styles/tokens.css`).
2. The Arclivo Mobile baseline Indigo/Slate palette (`LIGHT_BASELINE_PALETTE` `#4338CA` / `DARK_BASELINE_PALETTE` `#A5B4FC`).
3. The aligned Library Portal layout dimensions (`16rem` expanded sidebar, `4.25rem` collapsed sidebar, `3.5rem` sticky header).

## Tokens & Typography
- Font stack: `var(--font-family-sans), "Noto Sans Devanagari", "Kohinoor Devanagari", system-ui, sans-serif` (supports crisp Hindi + English rendering).
- Tabular numeric alignment (`.tabular-nums`) for roll numbers, admission numbers, attendance counts, percentages, and timestamps.
- Surfaces use `data-slot="surface"` with `var(--shadow-xs)` and `10px` radius cards (`border border-border bg-card`).
- Status badges (`TeacherStatusIndicator`) use semantic tones: `neutral`, `accent`, `success`, `warning`, `error` with accessible contrast.
- Reduced-motion media query disables unnecessary transitions when `prefers-reduced-motion: reduce` is enabled.

## Localization
- Full Hindi & English dictionary in `TEACHER_HINDI_LABELS` (`teacher-portal-config.ts`), consumed via `useTeacherT()` hooked into `PortalLocaleProvider`.
- Every navigation group, navigation item, header title, dashboard greeting, KPI label, quick action, empty state, and error state is localized.
