# 05 — Employee Self-Service Preservation

## Goal
Librarians remain school employees who need personal attendance, leave requests, payslips, HR documents, and profile/security settings — without those personal HR widgets hijacking their primary Library Desk landing page.

## How It Is Preserved in Phase 1
1. **Primary landing page switched**: `LIBRARIAN`-only staff land on `/portal/library` (`Arclivo Library Desk`), NOT `/portal/employee` or the generic school admin dashboard.
2. **Direct access from three clear locations**:
   - Top-right `Employee Self-Service` button inside `LibrarianDashboardView` header.
   - `My Account` group in `LibrarianSidebar` (`Employee Self-Service` -> `/portal/employee`).
   - User profile popover menu in `LibrarianHeader` (`Employee Self-Service`, `My Profile`, `Settings`, `Account Security`).
3. **Consistent Library Desk shell across personal routes**:
   - `apps/web/src/app/(self-service)/layout.tsx` detects `isLibrarianOnly = isLibrarianOnlyActor(workspace.context.roleKeys)`.
   - `apps/web/src/features/self-service/SelfServiceRouteShell.tsx` wraps `/portal/employee`, `/portal/account/*`, and `/portal/self-service` inside `LibrarianPortalShell` for librarian-only actors.
   - Cross-role query optimization: `(self-service)/layout.tsx` skips `resolveStudentShellContext()` and `resolveParentShellContext()` when `isLibrarianOnly` is true, preventing unnecessary database queries.
4. **Zero regression to other roles**:
   - Multi-role staff (e.g., `LIBRARIAN` + `SCHOOL_ADMIN` or `LIBRARIAN` + `PRINCIPAL`) continue using `SchoolPortalLayout` with role switching.
   - Student-only, Parent-only, Teacher, and standard Employee self-service shells remain unchanged (verified by Vitest suite).
