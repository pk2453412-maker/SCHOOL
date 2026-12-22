# 03 — School Admin Phase 3 Feature Parity Matrix

Machine-readable source: [02_PHASE_03_FEATURE_PARITY.json](file:///c:/Users/i-Windows/Documents/BOT/docs/mobile/phase-03-school-admin/02_PHASE_03_FEATURE_PARITY.json).

| ID | Module | Feature | Mobile Route | Status |
| --- | --- | --- | --- | --- |
| ADM-01 | Dashboard | Overview, KPIs, Quick Actions, Action Required, Attendance Summary, Schedule, Activity | `/(admin)` | IMPLEMENTED_UNIT_TESTED |
| ADM-02 | Navigation | 5-Tab Bar (`Home`, `People`, `Manage`, `Approvals`, `More`) EN+HI | `/(admin)/_layout.tsx` | IMPLEMENTED_UNIT_TESTED |
| ADM-03 | Students | Directory, search, filter, pagination | `/(admin)/people` | IMPLEMENTED_UNVERIFIED |
| ADM-04 | Students | 3-step admission wizard + duplicate check | `/(leadership)/students/create` | IMPLEMENTED_UNVERIFIED |
| ADM-05 | Students | Profile + Generate ID + Draft Cert + Transfer + Withdraw | `/(leadership)/students/[id]` | IMPLEMENTED_UNVERIFIED |
| ADM-06 | Students | Bulk promotion preview & idempotent execute | `/(leadership)/students/promotions` | IMPLEMENTED_UNIT_TESTED |
| ADM-07 | Admissions | Applications review, reject, convert | `/(leadership)/admissions` | IMPLEMENTED_UNVERIFIED |
| ADM-08 | Admissions | Enquiries status workflow (`GET/PATCH`; no admin `POST` API) | `/(leadership)/admissions/enquiries` | PARTIAL |
| ADM-09 | Guardians | Directory + linked children (siblings) sheet | `/(leadership)/guardians` | IMPLEMENTED_UNVERIFIED |
| ADM-10 | Documents | Student ID cards (list/revoke) + certificates (approve/issue) | `/(leadership)/documents` | IMPLEMENTED_UNVERIFIED |
| ADM-11 | Employees | Directory, profile, onboarding, departments, staff ID/certs (reuses `/(hr)`) | `/(admin)/people`, `/(hr)/*` | IMPLEMENTED_UNVERIFIED |
| ADM-12 | Academics | Academic sessions list/create/current/lock/unlock/archive | `/(leadership)/academics/sessions` | IMPLEMENTED_UNIT_TESTED |
| ADM-13 | Academics | Classes & sections directory (create requires grade metadata picker) | `/(leadership)/academics/classes` | PARTIAL |
| ADM-14 | Academics | Subjects list + Add Subject | `/(leadership)/academics/subjects` | IMPLEMENTED_UNVERIFIED |
| ADM-15 | Academics | Teacher allocation & Class Teacher assignment | `/(leadership)/academics/allocations` | IMPLEMENTED_UNVERIFIED |
| ADM-16 | Timetable | Daily timetable + teacher substitutions (weekly grid builder web-first) | `/(leadership)/academics/{timetable,substitutes}` | PARTIAL |
| ADM-17 | Attendance | Student & staff registers, draft/submit | `/(leadership)/attendance` | IMPLEMENTED_UNVERIFIED |
| ADM-18 | Approvals | Leave, attendance corrections & tasks inbox | `/(admin)/approvals` | IMPLEMENTED_UNVERIFIED |
| ADM-19 | Calendar | Monthly calendar + Add Event / Holiday | `/(leadership)/calendar` | IMPLEMENTED_UNVERIFIED |
| ADM-20 | Bulk Ops | Student CSV/XLSX/PDF export + templates + web import studio | `/(leadership)/students/import-export` | PARTIAL |
| ADM-21 | Reports | Saved reports workspace | `/(admin)/reports` | IMPLEMENTED_UNVERIFIED |
| ADM-22 | Phase 4 | Finance, payroll, exams, library, transport, hostel, inventory, CMS, settings | Preserved under `More` | ASSIGNED_PHASE_04 |

Status legend matches Phase 03 instructions honestly: live PostgreSQL + device tests are pending Docker Desktop startup (`IMPLEMENTED_UNVERIFIED` / `IMPLEMENTED_UNIT_TESTED`).
