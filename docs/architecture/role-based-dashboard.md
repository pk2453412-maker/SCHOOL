# Role-Based Dashboard Engine

## Architecture
Arclivo operates one configurable dashboard engine (`SchoolDashboardWorkspace` + `getAuthorizedDashboardPayload`) driven by `dashboardPresetRegistry` (`apps/web/src/features/dashboard-widgets/dashboard-presets.ts`) and `dashboardWidgetRegistry`.

## Supported Role Presets (20)
- Executive & Operations: `SCHOOL_OWNER`, `SCHOOL_ADMIN`
- Academic Leadership: `PRINCIPAL`, `VICE_PRINCIPAL`, `ACADEMIC_COORDINATOR`, `EXAMINATION_CONTROLLER`
- Branch & Functional Staff: `BRANCH_ADMIN`, `ADMISSION_MANAGER`, `WEBSITE_MANAGER`, `ACCOUNTANT`, `HR_MANAGER`, `RECEPTIONIST`, `LIBRARIAN`, `TRANSPORT_MANAGER`, `HOSTEL_WARDEN`, `CLASS_TEACHER`, `TEACHER`
- Future Self-Service Portal Presets (Phase 28): `STUDENT`, `PARENT`
- Generic Fallback: `CUSTOM_ROLE`

## Layout Resolution & Customization (`PATCH /api/v1/school/dashboard/preferences`)
1. `resolveDefaultPresetKey` maps the user's active role keys deterministically to a baseline preset (falling back to `CUSTOM_ROLE`).
2. Saved user configurations live in PostgreSQL (`dashboard_preferences`) keyed by `(school_id, membership_id)`.
3. `resolvePermittedDashboardLayout` validates every widget against `isWidgetPermittedForSubject` (checking `requiredPermissions`, `requiredScope === "SCHOOL"`, and `featureKey` subscription entitlement).
4. Attempting to inject unauthorized widgets into `PATCH /api/v1/school/dashboard/preferences` returns `403 FORBIDDEN` and logs `dashboard.customization.rejected`.
5. Preset switches never elevate permissions; users can only activate presets matching their roles or `CUSTOM_ROLE`.
