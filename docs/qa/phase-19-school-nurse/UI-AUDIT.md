# Phase 19 — Health & Medical Profile UI Audit

**Scope:** Authorized Student Health & Emergency views (`StudentProfile.tsx` on Web/PWA, `/(leadership)/students/[id].tsx` on Android), Hostel Safety/Welfare/Medical views (`HostelWardenWorkspace.tsx`, `HostelOperationsPart2.tsx`).

---

## 1. Website & PWA (`StudentProfile.tsx`)
- **Non-Sensitive Viewers (`!students.view_sensitive`):** Card explicitly states `"Sensitive health alerts, allergies, and blood group are hidden (students.view_sensitive required)."` with no hidden inputs or leaked values.
- **Authorized Viewers (`students.view_sensitive`):** Displays `Blood Group`, `Dietary Notes`, `Medical Alert Summary`, and `Allergies Summary` inside `Personal Information`. When `students.update` is also held, provides a responsive `sm:grid-cols-2` form (`Save Health Summary`) backed by `PATCH /api/v1/school/students/[id]`.
- **Emergency Contacts (`guardians.view`):** Displays ordered priority, contact name, relationship, phone, and authorized-pickup status cleanly.
- **Live Browser Screenshot Verification:** **BLOCKED** (Docker PostgreSQL unavailable for live login).

---

## 2. Android App (`students/[id].tsx` & `HostelOperationsPart2.tsx`)
- **Medical & Allergy Indicators (`students/[id].tsx`):**
  - Renders `Medical Alert` with high-contrast **`ALERT`** (`error`) indicator and `Allergies` with **`ALLERGY`** (`warning`) indicator strictly when backend returns them (`students.view_sensitive`), plus `Emergency Contacts` card strictly when `emergencyContacts` is non-empty (`guardians.view`).
  - Verified clean empty/omitted state when backend returns `null` / `[]` (`phase19-health-profile-mobile.test.tsx`).
- **Hostel Safety & Medical Records (`HostelOperationsPart2.tsx`):**
  - Welfare sheet now lets authorized (`hostel.manage_sensitive`) hostel staff select `Student Welfare` (`WELFARE`) or `Medical Assistance` (`MEDICAL`) with confidentiality flag always set (`confidential: true`).
- **Physical Device / Safe-Area Runtime:** **BLOCKED** (`adb`/Android emulator unavailable).
