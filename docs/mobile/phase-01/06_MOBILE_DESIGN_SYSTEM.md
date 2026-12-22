# 06 — Mobile Design System & Tokens

Location: `apps/mobile/src/design-system/`

- **Palette (`tokens/palette.ts`):** `LIGHT_BASELINE_PALETTE` & `DARK_BASELINE_PALETTE`, plus `resolveAccessibleBrandAccent()` guaranteeing WCAG AA `>= 4.5:1` contrast against both light `#FFFFFF` and dark `#191B20` surfaces.
- **Typography (`tokens/typography.ts`):** `metricHero` (28), `screenTitle` (22), `sectionTitle` (17), `rowTitle` (15), `body` (15), `bodyMedium` (14), `buttonLabel` (15), `meta` (13), `micro` (12), `tabular-nums` for metrics/money, Devanagari font fallback (`Noto Sans Devanagari`).
- **Spacing & Targets (`tokens/spacing.ts`):** `4, 8, 12, 16, 20, 24, 32`; touch targets `48dp` Android / `44pt` iOS; restrained radii (`4, 8, 10, 12, 24, 999`).
- **Reusable Components:** `AppScreen`, `AppHeader`, `ScreenHeader`, `MetricTile`, `ListRow`, `SurfaceGroup`, `SectionHeader`, `StatusIndicator`, `FilterChip`, `SegmentedControl`, `AppButton`, `PrimaryButton`, `SearchInput`, `TextInputField`, `SelectInput`, `BottomSheet`, `ConfirmationDialog`, `Toast`, `ApiQueryErrorState`, `EmptyState`, `DashboardSkeleton`, `DirectorySkeleton`, `RoleWorkspaceShell`, `MyWorkspaceHubContent`.
- **Startup & Branding:** `BrandedSplash.tsx` + `BrandedLogoMark.tsx` (light/dark canvas sync, `0.9 -> 1` subtle fade/scale, reduced-motion respected, offline retry).
- **Hermes Safety Note:** Never pass `bigint` to `Intl.NumberFormat.format()` on Android Hermes — use `formatMinorMoney()` (`formatWholeDigits()`) from `accountant-api.ts`.
