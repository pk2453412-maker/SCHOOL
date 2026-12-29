# School plans · Phase 3

In **Super Admin → Schools → select a school → Custom plan**, use the same four steps as Phase 2.

1. Select features. Subscription eligibility still applies.
2. In **Roles**, use **+ Custom role** to name a branch role and select permissions across enabled features. The catalog includes implemented, delegable school actions with branch access. Where a matching View action exists, it is included with any dependent action. Custom roles created here are edited here. Clearing the role checkbox disables it while retaining its definition and history.
3. Open **User limits** to cap a standard or custom role. A blank limit is unlimited. Disable a role to offer no access. A login counts once for each distinct role across the school, even if the role is assigned at several branches. An active nonexpired assignment reserves its seat until revocation or expiry, including during suspension. Unaccepted invitation links alone do not reserve seats. The count of active staff logins is separate.
4. In **Staff duties**, select an active employee and branch. Check additional eligible roles for that login. Roles assigned outside the plan are displayed as read-only. Ownership, administrator access and family portals retain their separate provisioning flows. The teacher library duty remains available without assigning the Librarian role.
5. **Review** lists limit changes, custom role changes and staff assignments being added, kept or removed. A reason and confirmation are required. Removing an additional assignment frees a seat when that login has no other assignment for the same role. A transfer can be saved in one change. Selecting a different preset clears the draft duties and additional assignments, so review removals before confirming.

## Deployment and verification

Apply migrations `20270518000000_school_role_capacity` and `20270518000100_school_plan_assignment_scopes` after Phase 2 and before rolling out the application. The new selection fields are optional for saved Phase 2 plans. Plans and assignment inserts share a per-school transaction lock. The database checks user limits at assignment time, including invitations accepted after the last seat was filled.

Run the following against the isolated QA fixtures described in [Phase 2](phase-2-builder.md).

```powershell
$env:RUN_SCHOOL_PLAN_QA = "1"
pnpm exec vitest run tests/qa/school-plan.integration.test.ts apps/web/src/features/platform/school-plan
```

The rollback test creates a second campus, assigns the same custom role to one teacher in both branches, verifies branch isolation and the single-seat cap, rejects an additional login and an unauthorized permission, edits permissions, transfers the seat and verifies access removal. The browser component tests cover the draft, user limits and review screens. These checks do not cover production deployment, invitation delivery or offline synchronization.
