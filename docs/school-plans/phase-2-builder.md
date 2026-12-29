# School plans · Phase 2

Open **Super Admin → Schools → select a school → Custom plan**. The builder requires `platform.schools.features.manage`. The selected school is checked again on save.

1. Start from current access or pick a preset. Small school offers 8 roles, medium offers 17, and the full preset offers all 26 standard roles. Owner only starts with zero features. The actual selection depends on subscription eligibility. Starting a preset clears additional duties in the draft.
2. Choose features and roles. School Owner stays selected. Custom domain requires Website builder. School-specific roles, when present, are selectable individually. Role availability alone does not assign a role or bypass the school's existing delegation, two-factor or resource scope rules.
3. For library duties, select an active teacher and branch. Issue, return and manage books each require catalog access. The duty stays tied to that teacher assignment and branch. Removing the assignment ends access.
4. Review the differences and affected assignment counts. Enter a reason and confirm before saving. Drafts stay in the browser component until saved or discarded. A stale save requires reloading the latest plan.

## Access and rollout

Apply the `20270517000000_school_access_plan` migration before rolling out the application. Existing schools retain legacy module and role behavior until the first save. The custom plan then controls module selection in place of manual overrides. A paid feature requires current subscription coverage, with trial and grace expiry checks. HR, Front office, Procurement and Assets are separate toggles for existing operations outside the 19 seeded billing features. New pricing and seat limits are outside Phase 2.

Disabling a role removes its grants from school authorization checks. Stored assignments remain intact, so re-enabling a role restores its still-active assignments. Other permitted roles can independently grant the same actions. Removing a duty in the builder deletes that selection. Plan saves increment the school's authorization version and write a platform audit event.

## Verification

Run `pnpm exec vitest run apps/web/src/features/platform/school-plan` for the UI and selection rules. The integration test requires the isolated local QA Compose database, migrations, a fictional Super Admin and the SPS-DEMO-001 school fixture with its teacher persona.

```powershell
$env:RUN_SCHOOL_PLAN_QA = "1"
pnpm exec vitest run tests/qa/school-plan.integration.test.ts
```

The integration test builds a temporary subscription in a rollback-only transaction. Application calls run as the restricted database role. It checks school separation, rejection of stale changes, branch duties, role filtering, read-only tenant access and access removal within an active session. Native app and installed PWA navigation, offline state and subscription checkout need separate end-to-end coverage.
