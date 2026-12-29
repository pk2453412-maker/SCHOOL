-- Limit new scope rows to the branch already recorded by the plan assignment.
CREATE POLICY plan_assignment_scope_insert ON role_assignment_scopes
AS RESTRICTIVE FOR INSERT TO arclivo_app
WITH CHECK (
  scope = 'BRANCH' AND public.company_admin_database_context()
  AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
  AND EXISTS (
    SELECT 1 FROM public.school_role_assignments a
    WHERE a.id = role_assignment_scopes.assignment_id
      AND a.school_id = role_assignment_scopes.school_id
      AND a.branch_id = role_assignment_scopes.branch_id
      AND a.status = 'ACTIVE'
      AND a.assigned_by_platform_membership_id =
        NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
  )
);
GRANT INSERT ON role_assignment_scopes TO arclivo_app;
