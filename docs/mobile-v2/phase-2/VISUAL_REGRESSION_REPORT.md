# Visual Regression & Refinement Passes Report (Phase 2)

## Pipeline Summary
1. Captured **16 Before PNG screenshots** of the pre-Phase 2 UI in `artifacts/qa/mobile-v2-phase2/before/png/`.
2. Executed 3 sequential visual refinement passes inspecting real PNG renders via Chrome DevTools (`159.0.8154.60`) and Vitest (`capture-screens.test.tsx`).
3. Captured **26 After PNG screenshots** in `artifacts/qa/mobile-v2-phase2/after/png/` across Light mode, Dark mode, English, Hindi, Form/BottomSheet, Profile Detail, Timetable (`ScheduleCalendar`), and System States (`Skeleton`, `EmptyState`, `SearchEmptyState`, `NetworkErrorState`, `ServerErrorState`, `PermissionDeniedState`, `SessionRecoveryState`, `OfflineBanner`).

## Three Visual Refinement Passes Executed

### Pass 1 — Structure & Information Architecture
- Replaced generic `"Welcome, <name>"` banners, duplicated school identity blocks, and multi-card stacks with crisp `DashboardHeader` + 2x2 `MetricTile` + `SectionHeader` + hairline `SurfaceGroup` rows.
- Replaced dense homework/faculty/student card boxes with compact `ListRow` / `PersonRow` lists.
- Separated `Timetable` into mobile-native `Day | Week | Agenda` switcher (`09b-student-calendar-light-en.png`).
- **Fixed during pass**: Wrapped horizontal `FilterChip` bar on Reports (`07-admin-reports`) and `ChildSwitcher` on Parent Home (`10-parent-dashboard`) to stop narrow-viewport overflow, and wired `["student-timetable"]` cache key so calendar renders full period schedule instead of skeleton.

### Pass 2 — Visual Craft, Color & Typography
- Replaced harsh dark background `#09090B` and bright blue/purple tints with balanced slate Light (`#F7F8FA`/`#FFFFFF`/`#101828`) and Dark (`#101114`/`#191B20`/`#202226`/`#F4F5F7`) surfaces.
- Aligned all spacing to strict 4dp scale (`4/8/12/16/20/24/32`) and applied `tabular-nums` to all KPIs, fees, attendance percentages, and dates.
- **Fixed during pass**: Fixed Chrome single-edge border fallback rendering thick dark edges around hairline dividers (`ScreenHeader`, `ListRow`, `OfflineBanner`) and fixed Dark Mode `<TextInput>` white background bleed inside `TextInputField`/`PasswordInput` (`02-login-dark-en.png`).

### Pass 3 — Interaction Polish, Localization & States
- Upgraded `Switch` controls to `48x44px` accessible pill switches (`14-settings-*`).
- Standardized error cards (`SessionRecoveryState` with Sign in only vs Retry only on network errors).
- **Fixed during pass**: Translated dashboard KPI widget titles (`Total Students`, `Staff & Faculty`, `Today's Attendance`), quick actions (`Campus Operations`, `Web ERP Console`), Settings (`Default`, `Clear Downloaded Cache`), and Report categories into natural Hindi (`04-admin-dashboard-light-hi.png`, `14-settings-light-hi.png`).
