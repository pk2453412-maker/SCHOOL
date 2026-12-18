# Screenshot Manifest — Before & After Visual Evidence (Phase 2)

All screenshots were rendered authentically from React TSX mobile components using headless Google Chrome (`390x844` device scale 2, plus 8-width responsive geometry sweep).

## Before Baselines (`artifacts/qa/mobile-v2-phase2/before/png/` — 16 PNGs)
| File | Size (Bytes) | Visual Issues Identified |
| --- | --- | --- |
| `01-school-select-light-en.png` | `91,721` | Oversized welcome card, redundant onboarding paragraphs, nested secondary box |
| `02-login-light-en.png` | `69,712` | Redundant `Authorized Credentials` card chrome |
| `03-auth-recovery-light-en.png` | `45,392` | Heavy boxed layout |
| `04-admin-dashboard-light-en.png` | `127,393` | Generic `Welcome` banner, nested cards inside `QuickActionGrid` & panels |
| `04-admin-dashboard-dark-en.png` | `126,503` | Near-black `#09090B` contrast harshness |
| `04-admin-dashboard-light-hi.png` | `123,609` | Mixed EN/HI copy on dashboard sections |
| `05-admin-people-light-en.png` | `63,759` | Bulky individual student cards instead of compact rows |
| `06-admin-approvals-light-en.png` | `70,011` | Large approval cards |
| `07-admin-reports-light-en.png` | `114,978` | Stacked heavy cards |
| `08-admin-more-light-en.png` | `62,183` | Oversized card wrappers per menu link |
| `09-student-dashboard-light-en.png` | `114,603` | Cards-inside-cards for classes & assignments |
| `10-parent-dashboard-light-en.png` | `116,424` | Heavy card stacking |
| `11-teacher-dashboard-light-en.png` | `116,716` | Bulky action boxes |
| `12-employee-dashboard-light-en.png` | `96,674` | Nested cards for leave balances & actions |
| `13-notifications-light-en.png` | `77,994` | Spaced notification boxes instead of compact inbox rows |
| `14-settings-light-en.png` | `133,475` | Heavy settings card blocks |

## After Redesign Captures (`artifacts/qa/mobile-v2-phase2/after/png/` — 26 PNGs)
| File | Size (Bytes) | Verified Visual State |
| --- | --- | --- |
| `01-school-select-light-en.png` | `39,132` | Clean `Find your school` minimalist onboarding, `हिंदी` switcher |
| `02-login-light-en.png` | `45,353` | Compact `SPS-DEMO-001` header + clean sign-in inputs |
| `02-login-dark-en.png` | `45,941` | Deep slate `#101114` background, `#191B20` dark inputs, `#A5B4FC` button |
| `02-login-light-hi.png` | `46,568` | Clean Hindi sign-in flow |
| `03-auth-recovery-light-en.png` | `46,796` | Toast recovery banner (`Session expired. Sign in again.`) + reset form |
| `04-admin-dashboard-light-en.png` | `110,210` | `DashboardHeader`, 2x2 `MetricTile`, hairline `PENDING APPROVALS` & `QUICK ACTIONS` |
| `04-admin-dashboard-dark-en.png` | `112,320` | Consistent Dark Theme `#101114` / `#191B20` admin overview |
| `04-admin-dashboard-light-hi.png` | `93,711` | Translated Hindi metrics, sections & quick actions |
| `05-admin-people-light-en.png` | `68,308` | Compact `SegmentedControl` + `SearchInput` + hairline `PersonRow` directory |
| `05b-profile-detail-light-en.png` | `82,894` | Clean Student Profile identity + grouped label-value records |
| `06-admin-approvals-light-en.png` | `69,500` | Compact pending tasks list with status indicators & reject/approve actions |
| `07-admin-reports-light-en.png` | `82,303` | Wrapped `FilterChip` bar, hairline `Saved Reports` (`Run`) + `Catalog` |
| `07-admin-reports-dark-en.png` | `82,932` | Dark mode Analytics & Saved Reports |
| `08-admin-more-light-en.png` | `64,715` | Clean Notion/Linear-style sectioned `ListRow` navigation & destructive `Sign out` |
| `09-student-dashboard-light-en.png` | `114,873` | Chronological student home, attendance %, `Next class` rail, pending homework |
| `09b-student-calendar-light-en.png` | `57,214` | `ScheduleCalendar` (`Day | Week | Agenda`) with weekday strip & period timeline |
| `10-parent-dashboard-light-en.png` | `101,828` | Wrapping multi-child switcher, tabular Fee Balance, Transport route row |
| `11-teacher-dashboard-light-en.png` | `100,168` | Role switcher (`Teacher`/`Employee`), Today's Schedule rail, 1-tap actions |
| `12-employee-dashboard-light-en.png` | `85,301` | Present status & leave balance KPIs, Check-In/Out row, Announcements |
| `13-notifications-light-en.png` | `59,164` | Compact notification inbox rows with unread soft background accent |
| `14-settings-light-en.png` | `86,257` | Grouped `Account`, `Preferences` (`SegmentedControl` + switches), `Support` |
| `14-settings-dark-en.png` | `87,662` | Clean Dark Mode settings & high-contrast toggles |
| `14-settings-light-hi.png` | `73,955` | Full Hindi Settings (`सेटिंग्स`, `डिफ़ॉल्ट`, `सिस्टम`, `कम डेटा मोड`) |
| `15-forms-and-sheet-light-en.png` | `72,078` | Scrimmed `BottomSheet` (`Filter by class`) over standardized form controls |
| `16-states-gallery-light-en.png` | `42,155` | `OfflineBanner`, `DashboardSkeleton`, `ListSkeleton`, `EmptyState`, error gallery |
| `16-states-gallery-dark-en.png` | `43,541` | Dark Mode system skeletons, empty & offline banner |
