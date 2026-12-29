# School plans · Phase 1 access audit

A school should be able to buy Library, assign circulation to an existing teacher and leave the Librarian role unavailable for new assignments. The current product has module entitlements and staff permissions. It lacks a school-specific list of available role templates and a shared way to check that list across clients.

This audit covers repository defaults. It does not inventory customers, change any subscriptions, grant access or set prices. All policy examples below are proposals for review.

## Proposed school choices

1. Pick the modules and individual actions included in the subscription. Show prerequisites before activation.
2. Pick the roles that the school may use. Offer a blank selection and editable examples with 8, 17 or all 26 role types. Preserve the last active owner. Never automatically assign every available role.
3. Assign people to duties within their school and branch. Only offer actions that the school bought and the administrator can delegate. Keep personal, class and linked-child restrictions even when several duties share a login.
4. Count unique active employees separately from roles. One person with two duties uses one staff seat. If a contract includes per-role limits, count that person once under each role, regardless of the number of branch assignments. Count students and parent identities separately.
5. Preview who loses access before changing a plan. Keep records and assignment history. Recheck the plan, assignment, denials and scope on the server and refresh all signed-in clients. Re-enabling a removed duty should require an explicit assignment review.

**Example** — A school buys Library without a dedicated librarian. Give a Teacher a branch-specific duty with `library.view`, `library.issue` and `library.return`. Book management and export remain outside that duty. Switching off Library should remove these three actions while the teacher's classes continue to work. Resolve pending loans or designate a transition owner before ending service.

## Role inventory and suggested selection rules

Numbers count distinct template grants by registry status before school, branch, assignment, subscription or resource checks. A planned entry is excluded from normal template seeding. The final column is a recommendation for the selector, not a statement of existing enforcement. A role's optional permissions should not force a purchase.

| School role | Implemented | Planned | When to offer |
| --- | ---: | ---: | --- |
| School Owner | 481 | 14 | Ownership and handover. Keep an active owner. |
| School Admin | 438 | 5 | School administration with purchased areas only |
| Branch Admin | 211 | 0 | Branch administration with assigned branches |
| Principal | 196 | 0 | School leadership |
| Vice Principal | 57 | 0 | Delegated leadership |
| Academic Coordinator | 118 | 0 | Academic planning |
| Examination Controller | 62 | 0 | Examinations |
| Teacher | 87 | 2 | Teaching duties with assigned classes and subjects |
| Class Teacher | 44 | 2 | Additional class responsibility for an eligible teacher |
| Accountant | 68 | 0 | Fees or accounting. Select collection, refund and approval separately. |
| HR Manager | 97 | 0 | HR duties. Add payroll only when purchased. |
| Receptionist | 23 | 0 | Reception, visitor handling or admissions |
| Admission Manager | 36 | 0 | Admissions. Require student management for enrollment actions. |
| Librarian | 13 | 2 | Library. Allow circulation as a smaller staff duty. |
| Transport Manager | 21 | 0 | Transport |
| Transport Driver | 11 | 0 | Transport with an assigned route or trip |
| Bus Attendant | 11 | 0 | Transport with assigned duties |
| Hostel Warden | 30 | 0 | Hostel |
| Inventory Manager | 14 | 1 | Inventory |
| Inventory Clerk | 6 | 0 | Inventory with limited stock actions |
| Procurement Manager | 13 | 1 | Purchasing. Require inventory for stock receipt actions. |
| Asset Manager | 8 | 2 | Asset tracking |
| Front Office Staff | 10 | 1 | Front office or visitor duties |
| Website Manager | 40 | 4 | Website builder. Add publishing and domain actions separately. |
| Student | 21 | 0 | Student portal with own records |
| Parent | 29 | 0 | Parent portal with verified child links |

## Findings that affect the next phases

| Priority | What the audit found | Decision or change needed |
| --- | --- | --- |
| Before activation | The [plan schema](../../packages/billing/src/validations/catalog.ts) stores features and broad limits including custom role count. [Role listing, cloning and assignment](../../packages/permissions/src/server/role-management.service.ts) use active system and school roles. There is no plan list for specific roles or per-role seats in these paths. | Store permitted templates separately from the school's selection. Apply the same decision to invitations, cloning, assignment, direct requests and existing sessions. A custom role cannot recover a disabled action. |
| Before activation | All 26 current templates have at least one implemented grant limited to a resource. The [template helper](../../packages/permissions/src/registry/role-registry.ts) adds own payslip access to 24 roles. Generic assignment options reject a grant without school or branch scope. Direct assignment and revocation also reject resource scopes. The [invitation path](../../apps/web/src/server/school/school-erp.service.ts) checks every grant against a single requested scope. | Separate administrative assignment scope from record access. Verify eligibility for the personal or linked record. Keep the existing delegation and explicit denial checks. Confirm onboarding, transfer and revocation with the real forms. Seeded logins alone do not prove these workflows. |
| Before activation | The [platform module view](../../apps/web/src/server/platform/school-module-control.service.ts) and [runtime entitlement resolver](../../packages/database/src/features/feature-entitlements.ts) use different subscription statuses and time checks. An affirmative override may survive a plan change. [School provisioning](../../packages/database/src/provisioning/school-provisioning.ts) initially disables features. [Applying a plan](../../apps/web/src/server/platform/school-provisioning.service.ts) clears overrides for included features. | Share a single entitlement decision for trial, pending payment, active, past due, grace, expiry and changes. Separate school preferences from approved time-limited exceptions. Test both upgrade and downgrade dates. |
| Before activation | [Default setup](../../packages/database/prisma/seed.ts) defines 19 features. The permission registry uses 21 distinct keys. Analytics, Communication and LMS are absent from that seed, affecting 63 implemented permissions. Mobile App has a seed row but no direct permission key. [Website entitlements](../../apps/web/src/server/school/website-entitlements.ts) also read four separate add-ons. | Reconcile the catalog, define what an empty selection means and explicitly decide whether mobile is a channel or a paid feature. Preserve current customer access during migration. |
| Before activation | Of 576 school permission definitions, 525 are implemented and 51 planned. Of the implemented keys, 225 have no direct subscription key, including HR, assets, procurement, visitors and CMS actions. Separate module checks may still apply. One implemented permission, `academic_sessions.archive`, is absent from the default templates. | Classify each action as base, paid, dependent or unavailable. Review missing mappings individually. Do not sell a planned permission or infer a new grant from its name. |
| Before activation | The [Librarian template](../../packages/permissions/src/registry/role-registry.ts) includes planned `library.manage_fines` and `library.export`. The UI checks export permission, while the [report operation](../../apps/web/src/server/library/library-phase2.service.ts) starts under view permission and its [branch helper](../../apps/web/src/server/library/library-auth.ts) can accept the current branch without a separate action check. Earlier successful PDF/CSV generation did not establish correct export authorization. | Decide whether exports are included. Require the intended permission consistently for every report export and add positive and negative checks with identical branch context. Continue to describe fines as quotes. |
| Before rollout | The [ERP navigation registry](../../apps/web/src/features/navigation/erp-module-registry.ts) has 153 entries. 18 have a feature-linked required permission but no direct menu feature key. Three available Automation entries reference permission names missing from the school registry. The Website Manager's implemented CMS grants use separate checks from the older planned website actions. | Reconcile menu eligibility with server decisions. Review mixed-module menus one action at a time. Resolve Automation template, approval and execution names. Check deep links, report downloads, search, alerts and cached shortcuts. |
| Before rollout | The [app capability matrix](../../apps/mobile/src/permissions/role-capabilities.ts) covers all 26 roles. Its feature helper treats an empty list differently from the [workspace registry](../../apps/mobile/src/features/workspace/role-registry.ts). The [librarian landing page](../../apps/mobile/src/features/workspace/role-routes.ts) uses role identity, while [desk actions](../../apps/mobile/src/features/librarian/library-api.ts) use permissions. | Distinguish loading from an intentionally empty plan. Provide a duty switcher so a teacher can reach an authorized library task without changing primary identity. Refresh access after plan, role or branch changes and on reconnect. |

The platform already checks the prerequisite of Website Builder for Custom Domains. Other role-to-feature recommendations in this report require product approval. In particular, Payroll should not be a required purchase simply because a staff template includes personal payslips.

## Verification and handoff

Run `node scripts/qa/school-role-audit.mjs` from the repository root with the project Node version. It reads the school registry, seed declarations, ERP navigation and mobile capability declarations without connecting to a database. It writes an offline searchable report and CSVs into `artifacts/qa/school-role-audit/`. Only the generated report contains the data. Opening the source template directly will not load the report.

- `roles.csv` lists all 26 roles, scopes, app workspaces and linked features. `role-permissions.csv` lists 2,179 grant rows including 34 planned entries across 10 roles.
- `permissions.csv` lists all 576 school permissions, including permissions without a default role. `features.csv` lists the combined feature names, their source and direct links. `web-pwa.csv` covers navigation entries, permission requirements and their direct feature links.
- The generator checked 9,470 policy decisions using synthetic subjects, 73 eligible web navigation feature removals and 52 app module lookups. These checks exercise individual functions. They do not establish that every screen or API uses those functions.
- 31 existing tests passed across the policy evaluator, provisioning permissions, website entitlements, hostel, examinations, inventory and mobile navigation. The report was checked in Chromium at 320, 390 and 1360 px. The 8, 17 and 26 role examples are illustrative and do not restrict school choices.

**Phase 2 preview** should show selected features, available roles, staff and portal account counts, optional duties, prerequisite warnings, and a before/after view of affected users. The preview must distinguish buying a feature from assigning a person. Keep the preview read-only until activation rules are implemented and verified.
