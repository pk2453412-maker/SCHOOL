# Phase 22 — UI & Responsive Layout Audit

**Platforms Audited:** Website & PWA (`FrontOfficePortal.tsx`, `StudentProfile.tsx`, `HostelWardenWorkspace.tsx`), Android (`apps/mobile/app/(receptionist)/appointments.tsx`, `apps/mobile/app/(leadership)/admissions/enquiries.tsx`, `apps/mobile/app/(leadership)/students/[id].tsx`).

---

## 1. Website & PWA UI
- **Front Office Appointments (`FrontOfficePortal.tsx`):** Search bar (`aria-label="Search appointments"`) and wrapping filter pills (`All`, `Today`, `Requested`, `Confirmed`, `Completed`, `Cancelled / No show`) wrap cleanly in the card header alongside `overflow-x-auto` table container and tactile row action buttons (`Confirm`, `Complete`, `No show`, `Cancel`).
- **Live Browser & PWA Runtime Verification:** **BLOCKED** (Docker PostgreSQL engine unavailable on host for end-to-end browser verification).

## 2. Android App (`apps/mobile`)
- **Receptionist Appointments (`(receptionist)/appointments.tsx`):** Features search bar, horizontal `FilterChip` bar, timezone-normalized `formatSchoolDateTime`, searchable host selector (`SelectInput`), 30-min conflict warning card, and keyboard-aware `BottomSheet` + `ConfirmationDialog`.
- **Admission Enquiries Follow-Up (`(leadership)/admissions/enquiries.tsx`):** Resolved nested `<button>` inside `<button>` DOM/accessibility violation by keeping `<StatusIndicator>` inside `ListRow.trailing` and opening a clean keyboard-aware `BottomSheet` for editing `Follow-up Notes` and choosing enquiry status including `CLOSED`.
- **Android Emulator / Hardware Runtime:** **BLOCKED** (`adb` / Android emulator unavailable on host).
