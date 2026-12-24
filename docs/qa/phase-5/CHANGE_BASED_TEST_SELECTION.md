# Change based test selection

## Commands

Plan local changes:

```powershell
pnpm qa:changed --level CHANGED_MODULE
```

Compare the latest commit with its parent in PowerShell. For a larger range, set `$BASE_SHA` to the earlier commit.

```powershell
$BASE_SHA = git rev-parse HEAD~1
$HEAD_SHA = git rev-parse HEAD
pnpm qa:changed --base-sha "$BASE_SHA" --head-sha "$HEAD_SHA" --level CHANGED_MODULE
```

Pass flags directly after `qa:changed`, without an extra `--`. The command prints a JSON plan and does not run tests. To execute, review the plan in `/admin/qa/code-changes` and queue only listed profile IDs after environment status is `VERIFIED`.

## Levels and current availability

| Level                   | Availability              | Current behavior                                                          |
| ----------------------- | ------------------------- | ------------------------------------------------------------------------- |
| `QUICK_SMOKE`           | Unavailable               | No approved startup/critical journey profile exists                       |
| `CHANGED_MODULE`        | Planning available        | Reviewed rules choose fixed profiles; low confidence broadens to all four |
| `FUNCTIONAL_REGRESSION` | Unavailable               | No role/module functional profile exists                                  |
| `VISUAL_DOCUMENT`       | Source profiles available | Four fixed source profiles; no browser visual acceptance                  |
| `FULL_RELEASE`          | Unavailable               | Never reported as run; missing suites are listed                          |

Resource estimates in the plan are estimates, not measurements. Registered profiles are bounded to two Vitest workers each and the QA worker processes one run at a time.

## Reviewed mappings

| Changed area              | Module scope and dependencies                                                              | Selected profile / gap                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Students                  | Directory, admissions, guardians, transfers; guardian authorization and document rendering | All four profiles; student/admissions/guardian workflows unavailable            |
| Finance/payroll           | Fee collection, accounts, reconciliation, payroll; ledger and payroll posting              | All four profiles; finance and payroll integration unavailable                  |
| Attendance                | Student/teacher/employee attendance and reporting                                          | All four profiles; workflow/reporting unavailable                               |
| HR/leave                  | Employees, staff attendance, leave, payroll; documents and attendance                      | All four profiles; employee/leave/payroll workflows unavailable                 |
| Website builder           | Pages, templates, media; responsive/accessibility/preview parity                           | Website, accessibility, visual source profiles; browser screenshots unavailable |
| Student document renderer | ID cards, certificates and downstream reports/fees                                         | Student document profile; employee/finance/QR/print gaps                        |
| Shared UI                 | Workspace/admin/website consumers; keyboard and semantics                                  | Accessibility-source and visual primitives; no browser scans                    |
| Database                  | Admin/school configuration; RLS, migration, financial consistency                          | All four profiles; isolated migration/database fixtures unavailable             |
| Auth/permissions          | Platform/workspace; every role and tenant visibility                                       | All four profiles; role/authorization contracts unavailable                     |
| QA worker/API             | QA admin surface; queue, permissions, release logic                                        | All four profiles; isolated API/worker/schedule integration unavailable         |

Unknown files, mixed mapped/unmapped changes, and empty confidence broaden to all four approved profiles. This is conservative profile selection, not functional coverage. Mandatory gates remain independent of smart selection.

## Implementation notes

The planner uses fixed repository path prefixes and `execFile` with fixed Git argument arrays. It rejects traversal and absolute Windows/POSIX paths, and validates SHA arguments. It caps displayed changed files at 500 and reports omitted counts. Generated `.expo` directories are ignored. CI currently requests a plan on pull requests and pushes; the plan is not an isolated test execution.
