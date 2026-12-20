# Removed Administrative Features (Student Experience Only)

No administrative modules were deleted from School Admin, Principal, Branch Admin, Teacher, HR, or Platform Admin portals.

## Removed from Student Navigation & Dashboard
- **Student Portal Preview** admin dashboard preset (`dashboard-presets.ts` updated to `Student Learning Workspace`; student-only logins redirect from `/portal` and `/portal/dashboard` to `/portal/student`).
- **School profile completion %** widget removed from Student dashboard.
- **Setup progress** (`/portal/setup`) — `erp-module-registry.ts` now requires `settings.view` instead of `school.view`.
- **School profile** (`/portal/settings/school`) — `erp-module-registry.ts` now requires `settings.view` instead of `school.view` OR `settings.view`.
- **Branding** (`/portal/settings/branding`) — `erp-module-registry.ts` now requires `settings.view` instead of `school.view` OR `settings.view`.
- **School-level Account & workspace configuration** — replaced for students with personal `/portal/student/settings`.
- **Global Search sidebar entry** — converted to contextual header search dialog (`Ctrl+K`) scoped strictly to student pages, subjects, homework, resources, and notices.
- **School / Branch / Administrative Switchers** — removed from Student header; replaced with static academic context (`Class & Section · Academic Session`).
- **School codes & technical identifiers** — removed from Student sidebar chrome.

## Verification
- Verified in `apps/web/src/features/self-service/StudentPortalV2.test.ts` that `STUDENT` role permissions exclude `/portal/setup`, `/portal/settings/school`, and `/portal/settings/branding`, while an admin with `settings.view` still receives all three.
