# 04 — Accountant Mobile Design System

- Built strictly on `@/design-system` (`AppScreen`, `AppHeader`, `MetricTile`, `SurfaceGroup`, `ListRow`, `FilterChip`, `StatusIndicator`, `SearchInput`, `TextInputField`, `ConfirmationDialog`, `Toast`, `DirectorySkeleton`, `DashboardSkeleton`, `EmptyState`, `ApiQueryErrorState`, `PermissionDeniedState`).
- Respects white-label school theme accent (`schoolAccentHex` / `schoolDarkAccentHex`) across light and dark modes.
- Financial figures formatted strictly through `formatMinorMoney(minor, currency, language)` using `Intl.NumberFormat("en-IN" | "hi-IN")` on integer minor units — zero floating-point drift or silently truncated digits.
- Income/success, overdue/error, pending/warning tones are always paired with clear text labels and icons (never color-only).
- Full Hindi/English dictionary in `apps/mobile/src/features/accountant/accountant-locale.ts`.
