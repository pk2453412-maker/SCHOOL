# Reusable Component Inventory (Phase 2)

Every component resides in `apps/mobile/src/design-system/` and shares one `ThemeProvider` (`useAppTheme()`) and localization context (`useAppLocale()`).

| Category | Components Implemented | Key Accessibility & Layout Guarantees |
| --- | --- | --- |
| **Layout & Navigation Shell** | `AppScreen`, `ScreenHeader`, `DashboardHeader`, `DetailHeader`, `ModalHeader`, `SearchHeader`, `useMobileTabScreenOptions` | Safe-area top/left/right edge handling, centered `680dp` tablet cap, keyboard avoidance, `44dp+` back/close buttons, compact tab bar (`60dp` height) |
| **Typography & Icons** | `AppText`, `ICON_SIZES`, `ICON_STROKE_WIDTH` | `tabular-nums` support on metrics/currency/dates, system font scaling, uniform outline `lucide-react-native` (`1.75` stroke) |
| **Buttons** | `BaseButton`, `PrimaryButton`, `SecondaryButton`, `TextButton`, `IconButton`, `AppButton` | `48dp` default height, `44dp` compact height, `accessibilityState={{ disabled, busy }}`, subtle haptic feedback |
| **Form Inputs** | `TextInputField`, `PasswordInput`, `SearchInput`, `SelectInput`, `DatePickerField` | `48dp` height, visible required `*` mark, focus ring, inline `polite` validation errors, BottomSheet-backed `SelectInput` & quick-date `DatePickerField` |
| **Indicators & Controls** | `Avatar`, `StatusIndicator`, `FilterChip`, `SegmentedControl`, `ProgressIndicator`, `FloatingActionButton` | Text + icon inside `StatusIndicator` (non-color reliance), `44dp` tab/chip height, `52dp` FAB |
| **List & Dashboard Surfaces** | `SectionHeader`, `SurfaceGroup`, `MetricTile`, `ListRow`, `PersonRow`, `DocumentRow`, `NotificationRow` | Single-level hairline-divided containers (`#E4E7EC`/`#2B2E35`), `54dp` row minHeight, chevron drill-down indicator, unread soft tint |
| **Overlays & Modals** | `BottomSheet`, `ConfirmationDialog`, `ActionMenu`, `Toast` | Scrim backdrop dismissal, accessible close target, destructive action confirmation dialog, `polite` toast feedback |
| **Data Visualization & Schedules** | `ChartContainer`, `AgendaList`, `ScheduleCalendar` | Real `react-native-svg` tabular bar charts (no decorative 3D), mobile-native `Day | Week | Agenda` timetable view with period time rails |
| **Loading, Empty & Error States** | `Skeleton`, `ListSkeleton`, `DirectorySkeleton`, `DashboardSkeleton`, `ProfileSkeleton`, `ReportSkeleton`, `TimetableSkeleton`, `NotificationSkeleton`, `DocumentSkeleton`, `InlineLoader`, `EmptyState`, `SearchEmptyState`, `ErrorState`, `NetworkErrorState`, `ServerErrorState`, `PermissionDeniedState`, `SessionRecoveryState`, `ApiQueryErrorState`, `OfflineBanner`, `OfflineSyncIndicator` | Role-appropriate skeletons instead of full-screen spinners, concise single-action recovery cards, no Retry button on invalid sessions (`SessionRecoveryState` only shows `Sign in`) |
