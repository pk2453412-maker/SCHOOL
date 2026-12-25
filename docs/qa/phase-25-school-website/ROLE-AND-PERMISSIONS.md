# Phase 25 — Website Roles & Permissions Analysis

**Scope:** `packages/permissions/src/registry/role-registry.ts`, `apps/web/src/features/website-builder/BuilderRouteView.tsx`, `apps/web/src/server/publishing/publication.service.ts`, and `apps/mobile/src/permissions/role-capabilities.ts`.

---

## 1. Website Roles & Separation of Duties

| Role Key | Website / CMS Permissions Granted | Restricted / Withheld Boundaries | Verified Evidence |
| :--- | :--- | :--- | :--- |
| **`WEBSITE_MANAGER`** | `school.website.view`, `edit_design`, `edit_content`, `manage_pages`, `manage_navigation`, `manage_theme`, `manage_media`, `manage_saved_sections`, `preview`, `apply_template`, `request_publication`, `view_versions`, `manage_seo`, `manage_redirects`, `manage_verification`, `view_analytics`, `media.manage` + `school.cms.*` | **NO** `school.website.publish`, `approve_publication`, `rollback`, `unpublish`, `schedule_publication`, `students.view`, or `platform.*` | `tests/qa/phase25-website-backend.test.ts` |
| **`SCHOOL_OWNER` / `SCHOOL_ADMIN`** | Full `school.website.*` + `school.cms.*` + `school.domains.*` including `publish`, `approve_publication`, `rollback`, `unpublish` | Separated from `platform.websites.*` | `role-registry.ts`, `BuilderRouteView.tsx` |
| **`PRINCIPAL`** | `school.cms.view`, `school.cms.content.review/approve`, `school.cms.notices.manage`, `school.cms.events.manage`, plus `PrincipalWebsiteCmsScreen` release oversight when granted | Gated by `caps.canViewWebsite` & `caps.canPublishWebsite` | `apps/mobile/app/(leadership)/principal/website-cms.tsx`, `tests/qa/phase25-public-website-web.test.tsx` |

- `SchoolPortalBuilderView` strictly checks `actorCtx.kind === "school"` and rejects platform actors (`AccessDeniedState`) (`tests/qa/phase25-public-website-web.test.tsx`).
