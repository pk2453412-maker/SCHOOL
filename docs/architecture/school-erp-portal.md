# School ERP Portal Architecture

## Overview
Arclivo School Cloud uses a single multi-tenant Next.js App Router portal shell (`apps/web/src/app/(portal)/layout.tsx`) backed by `SchoolPortalLayout` (`apps/web/src/features/workspace/SchoolPortalLayout.tsx`). All school roles — School Owner, School Admin, Principal, Branch Admin, Website Manager, teachers, accountants, librarians, transport/hostel coordinators, and custom roles — operate inside one shared codebase, PostgreSQL database, RBAC policy engine, and design system.

## Route Structure
Under the `(portal)` route group:
- **Core ERP Workspace**: `/portal` (alias `/portal/dashboard`), `/portal/setup`, `/portal/activity`, `/portal/calendar`, `/portal/notifications`, `/portal/tasks`, `/portal/search`
- **Integrated Functional Modules**: `/portal/admissions`, `/portal/website/*` (and `/website/*`), `/portal/billing` (`/billing`), `/portal/support/*` (`/support/*`), `/help`
- **Integrated Settings Workspace**: `/portal/settings/{general,school,branding,branches,academic-sessions,users,users/invite,users/[userId],roles,permissions,domains,notifications,security,preferences}` plus `/settings/access/*` and `/settings/domains/*`
- **Planned Module Guard**: `/portal/[module]` evaluates `erpModuleRegistry` metadata for registered future modules (`students`, `teachers`, `attendance`, `fees`, `examinations`, `library`, `transport`, `hostel`, `inventory`, `payroll`) and displays clear under-development / subscription notices with zero fabricated placeholder records, returning `404` for unregistered slugs.

## Shell Composition
- `SchoolSidebar` + `RoleAwareNavigation`: permission-, feature-, and status-aware collapsible navigation with live search filter, Favorites (`user_favorite_navigation`), and Recent paths (`user_workspace_preferences`).
- `SchoolHeader`: houses `WorkspaceSwitcher`, `BranchSwitcher`, `AcademicSessionSwitcher`, dynamic Breadcrumbs, `GlobalSearchDialog` (`Ctrl/Cmd+K`), quick actions launcher, `NotificationCenter`, `ThemeToggle`, and `AccountMenu`.
- `MobilePortalNavigation`: responsive drawer for viewports `< 1024px` (`360px`–`768px`) with workspace/branch/session pickers and collapsible navigation groups.
- **Visual Builder Exemption**: When editing pages under `/portal/website/builder` or `/website/builder`, `SchoolPortalLayout` renders a minimal return strip so the drag-and-drop canvas retains full viewport area without double sidebars.
