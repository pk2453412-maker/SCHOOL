# 03 — Vice Principal Navigation, Workflows & QA Status (Phase 07)

## Navigation (5 Bottom Tabs, EN + HI)
| Route Name | English | Hindi | Visibility |
| --- | --- | --- | --- |
| `index` | Home | होम | Always |
| `operations` | Operations | संचालन | Always |
| `academics` | Academics | शिक्षण | When `canViewAcademics || canViewTimetable || canViewExams` |
| `approvals` | Approvals | स्वीकृतियाँ | When `canViewApprovals` |
| `more` | More | अधिक | Always |
| `substitutions`, `teachers`, `students`, `syllabus`, `exams`, `departments`, `reports` | Hidden tabs | — | `href: null`, individually guarded in `route-policy.ts` |

## Route Guard Isolation
- `/(vice-principal)` allows `VICE_PRINCIPAL` (and higher leadership roles `PRINCIPAL`, `SCHOOL_OWNER`, `SCHOOL_ADMIN`), blocking `TEACHER`, `STUDENT`, `PARENT`, `EMPLOYEE`.
- Pure `VICE_PRINCIPAL` is explicitly **blocked** from `/(principal)`, `/(admin)`, `/(owner)`, `/(branch)`, and `/(academic-coordinator)` unless higher role granted.
- `/(roles)/vice-principal` redirects cleanly to `/(vice-principal)`.
- `AppState` foreground resume triggers `invalidateVicePrincipal(queryClient)`.

## 25 Connected ERP Workflows
- **Status:** **All 25 live PostgreSQL end-to-end workflows are `BLOCKED`** because local Docker Desktop engine (`dockerDesktopLinuxEngine`) is offline (`DOCKER_EXIT=1`).
- Key client-side behaviors covered in unit/jsdom tests (`tests/phase07-vice-principal.test.tsx`): role routing/isolation, 5 tabs EN/HI, `/dashboards/vice-principal` + `Current School Status` + `Needs Attention`, dark+Hindi Operations render, period time-bucketing, substitute conflict split + `Confirm Substitution` modal before `POST /api/v1/school/timetables/daily`, API error state never showing fake zeros, `/teachers` (`teachers.view`) + in-screen detail sheet with no HR/salary leak, `/examinations/invigilators` with no publish button, 403-free `Operational Reports`, and conditional `My Workspace` / `My Payslips` / `Notices` / `Departments` / `Reports`.

## Visual, Responsive & Performance Status
- **Visual screenshots (`320–1024px`, dark/light, Hindi/English, emulator, physical Android, iPhone Safari PWA):** **NOT CAPTURED** (live backend offline).
- **Performance practices applied:** server-side pagination on Teachers/Students, 300ms debounced search, `AbortSignal` forwarding on queries, school/branch/session/epoch-scoped TanStack Query keys, zero mock fallback zeros on failed requests, `useMemo` stabilized dependencies.
