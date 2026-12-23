# Role and workflow verification

The complete source inventories are in `artifacts/qa/phase-15/inventory/`. They contain 32 role definitions, each permission grant available in the registry, 1,524 web page and API routes, and 382 mobile routes. Route discovery records source presence. It does not establish working controls, parity or authorization.

The Android source uses the shared Expo workspace. The route families and APIs below were exercised in the isolated mobile integration run. Login, bootstrap, dashboard, and logout assertions passed for 25 personas at each named school. The production-mode workflow regression passed 101 checks against the legacy fixture school. Each feature under a route family has its own acceptance criteria.

| Roadmap phase | Persona | Website or portal area | Expo area | Live evidence and gaps |
| --- | --- | --- | --- | --- |
| 1 | Platform and school authentication | `/login`, `/admin`, `/portal` | `/(auth)`, mobile discovery and session bootstrap | 25 school logins and bootstrap responses. 2FA, recovery, account switching and lifecycle coverage remain incomplete. |
| 2 | School Owner | Portal dashboard and settings | `/(owner)` | Login and dashboard. Executive actions and reports need individual journeys. |
| 3 and 4 | School Admin | `/portal`, students, settings, academics, HR | `/(admin)` | Login and dashboard. UI creation of classes, staff and students remains separate. |
| 5 | Branch Admin | Branch-scoped portal and academic operations | `/(branch)` | Login and dashboard. Complete permissions within and between branches remain open. |
| 6 | Principal | Portal academic oversight and approvals | Principal workspace | Login and dashboard. Approval and reporting transitions need browser or native evidence. |
| 7 | Vice Principal | Academic and attendance oversight | Vice Principal workspace | Login and dashboard. Lesson review, communications and substitution journey remain open. |
| 8 | Academic Coordinator | Curriculum, lesson plans and timetable | Academic Coordinator workspace | Login and dashboard. Full revision and approval path remains open. |
| 9 | Receptionist | Front office, admissions and visits | `/(receptionist)` | Login, dashboard, and visitor registration, repeat check-in and checkout. Full admissions and handover proof remains open. |
| 10 | Transport Manager | `/portal/transport` | `/(transport)` | Login, dashboard and student route allocation verified. GPS updates and vehicle reconciliation need device and workflow evidence. |
| 11 | Transportation Driver and Bus Attendant | Driver and attendant workspaces | `/(roles)/driver` | Both logins and dashboards verified. Driver component tests passed with the real Expo packages installed. Live trip and background GPS proof remain open. |
| 12 | Hostel Warden | Hostel operations and assignments | `/(roles)/hostel` and workspaces | Login, dashboard, hostel assignment and persisted bed allocation through checkout passed. Consent and handover acceptance remain open. |
| 13 | Examination Controller | `/portal/examinations/controller` | `/(roles)/exams` and workspaces | Login, dashboard, controller workspace read, calculation and policy checks. Complete live registration, verification, publication and correction chain remains open. |
| 14 | Inventory Manager | `/portal/inventory/workspace` | `/(roles)/inventory` and workspaces | Login, dashboard, idempotent goods receipt and persisted balance readback. Stocktake approval now queues an idempotent in-app notification for its active creator. Full stocktake transaction, procurement and offline conflict recovery remain open. |
| Additional | Teacher and Class Teacher | Teacher portal, classroom and LMS | `/(teacher)` | One account with both roles. Homework publication, submission and return, plus attendance submission and guardian readback. |
| Additional | Student | Student portal | `/(student)` | Login, dashboard and cross-role homework submission. Full mobile camera, files and documents remain open. |
| Additional | Parent | Parent portal | `/(parent)` | Login, dashboard, two linked children, attendance, homework, results and report-card endpoints. |
| Additional | Front office employee | Employee self-service | `/(employee)` | Login, dashboard, attendance, tasks and payslip reads, leave submission and decision readback. |
| Additional | HR Manager | HR and employee workflows | HR and employee workspaces | Login, dashboard, HR reports and a leave decision passed. Full employee onboarding and approval variations remain open. |
| Additional | Accountant | Fees and accounting | Accountant workspace | Login, dashboard, fictional cash posting and official receipt download. External payments are outside this run. |
| Additional | Librarian | Library desk | Librarian workspace | Login, dashboard, catalog, card status, issue, renewal, return, physical stock checks, reservation, acquisition history, and PDF and CSV reports. |
| Additional | Admission Manager | Front office and CMS applications | Admission workspace | Login and dashboard. CMS permission context corrected after a live HTTP 500. |
| Additional | Website Manager | School website management | Website Management workspace | Login and dashboard. Design, publication and website parity remain open. |
| Additional | Inventory Clerk and Procurement Manager | Inventory and purchase operations | Inventory workspace | Both logins and dashboards verified. Approvals and school/branch/store restrictions need workflow coverage. |
| Additional | Asset Manager | Asset inventory | Inventory asset workspace | Login and dashboard. Asset QR lookup added to the shared verifier and covered by the live retest script. |

Twenty-seven of 32 registered role keys appear in successful login and bootstrap records, including the platform Super Admin browser TOTP check and a teacher with both Teacher and Class Teacher. The remaining registry roles are Platform Admin, Website Designer, Support Executive, Sales Executive and Billing Manager. Presence in a successful role session confirms access to that role identity. Workflow and permission coverage are tracked separately from login coverage.
