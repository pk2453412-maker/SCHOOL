# Complete Screen Migration Register (Phase 2)

All **76** TSX route files in `apps/mobile/app/` (**9** layouts + **67** screens/entry gates) were audited and migrated onto `@/design-system`. Zero routes still use legacy boxy `AppCard`, `AppModal`, or `<44dp` filter pills.

## 1. Root, Auth & Workspace Flows (10 Screens + 3 Layouts)
| Route | Role(s) | Previous Visual Defects | Phase 2 Redesign & Reused Components |
| --- | --- | --- | --- |
| `app/_layout.tsx` | Global | White navigation flash in dark mode; legacy `AppCard` lock | Theme-aware `contentStyle`, `SurfaceGroup`/`PrimaryButton` biometric lock, `OfflineBanner` |
| `app/index.tsx` | All | Generic slogan/loader text | Minimal native launch gate routing immediately from bootstrap/school state |
| `(auth)/school-select.tsx` | Public | Oversized boxes, marketing copy, double instructions | Minimal identity + `हिंदी/En` chip + `Find your school` input + inline validation |
| `(auth)/login.tsx` | All | Repeated school boxes + `Authorized Credentials` clutter | Compact school header with `Change`, autofocus identifier, `PasswordInput` toggle, `TextButton` links |
| `(auth)/forgot-password.tsx` | All | Nested boxes | Clean 2-step email -> code recovery form via `TextInputField`, `PrimaryButton`, `Toast` |
| `(auth)/activate.tsx` | Invited | Heavy card form | Clean school code + email + token + password activation flow |
| `(auth)/two-factor.tsx` | MFA | Oversized card | Compact OTP `TextInputField` + `PrimaryButton` verification |
| `(workspace)/select.tsx` | Multi-role | Card stack | Grouped `SurfaceGroup` workspace/school/branch selector rows |
| `(workspace)/maintenance.tsx`, `force-update.tsx` | Blocked/Maint | Plain stacked text | Clean single-focus `EmptyState`/`SurfaceGroup` with external update action |

## 2. School Admin & Operations Screens (6 Screens + 1 Layout)
| Route | Tab / Access | Redesign Highlights |
| --- | --- | --- |
| `(admin)/index.tsx` | Tab: Home | `DashboardHeader`, 2x2 `MetricTile` (`428`, `36`, `94.2%`, `2` + tabular nums), `PENDING APPROVALS`, `QUICK ACTIONS`, `ANNOUNCEMENTS`, `ALERTS` |
| `(admin)/people.tsx` | Tab: People | `SegmentedControl` (`Students`/`Employees`), `SearchInput`, hairline `PersonRow` directory, pagination footer, `BottomSheet` person detail |
| `(admin)/approvals.tsx` | Tab: Tasks | `SegmentedControl` (`All`/`Leave`/`Attendance`), compact approval rows, `ConfirmationDialog` approve/reject guard |
| `(admin)/reports.tsx` | Tab: Reports | Wrapping category `FilterChip` bar, `Saved Reports` (`Run` buttons), `ChartContainer` SVG bar chart + tabular preview |
| `(admin)/operations.tsx` | Stack from More | `FilterChip` desk switcher (Library/Transport/Hostel/Inventory/Reception), `TextInputField` barcode return, QR launch |
| `(admin)/more.tsx` | Tab: More | Grouped `Operations`, `Account`, and destructive `Sign out` `ConfirmationDialog` |

## 3. Student Screens (14 Screens + 1 Layout)
`index`, `learning` (Tab: Classes), `homework` (Tab: Tasks), `profile` (Tab: Profile), `homework/[id]`, `courses/[id]`, `quizzes`, `quiz/[id]`, `attendance`, `results`, `calendar` (`ScheduleCalendar` `Day | Week | Agenda`), `campus`, `documents`, `more` — all migrated cleanly to `DashboardHeader`, `ScreenHeader`, `DetailHeader`, `SurfaceGroup`, `ListRow`, `SegmentedControl`, `ScheduleCalendar`, `ProgressIndicator`, `AttendanceCalendar`, and `AssignmentUpload`.

## 4. Parent / Guardian Screens (10 Screens + 1 Layout)
`index`, `academics` (Tab: Academics), `fees` (Tab: Fees), `more` (Tab: More), `messages`, `leave` (`LeaveRequestForm` with `SelectInput` & `DatePickerField`), `meetings`, `payment-return`, `transport-hostel`, `documents` — wrapping `ChildSwitcher`, tabular `MetricTile` currency ledger, and PDF receipt viewers.

## 5. Teacher Screens (10 Screens + 1 Layout)
`index`, `classes` (Tab: Classes), `attendance` (Tab: Attendance with `44dp` `P`/`A`/`L` controls & `ConfirmationDialog`), `homework` (Tab: Tasks), `more` (Tab: More), `homework-create` (`DatePickerField` + `FilterChip`), `submission-review`, `marks`, `lesson-plans`, `meetings`.

## 6. Employee Screens (9 Screens + 1 Layout)
`index`, `attendance` (Tab: Attendance Check-in/Out + `AttendanceCalendar`), `leave` (Tab: Requests), `profile` (Tab: Profile), `tasks`, `payslips`, `documents`, `assets`, `more`.

## 7. Shared Utility Screens (9 Screens + 1 Layout)
`notifications`, `notification-preferences` (accessible `48x44` switches), `settings` (Light/Dark/System + EN/हिंदी selectors), `security` (`ConfirmationDialog` device revoke & sign-out-all), `requests` (`SelectInput` + `TextInputField`), `scanner` (`FilterChip` + `BarcodeScanner`), `document-viewer`, `offline-queue`, and dev-only `dev-diagnostics`.
