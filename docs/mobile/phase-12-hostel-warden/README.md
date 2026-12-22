# Phase 12 Hostel Warden workspace

The Hostel Warden landing route opens Home, Hostel, Attendance, Requests, and More in the Android application. The responsive workspace at `/portal/hostel` uses the same services and is reachable after signing in through the school's iPhone PWA. Existing Hostel child routes continue to serve the school portal.

## Website-to-mobile mapping

| Existing capability | Mobile entry | Shared record |
| --- | --- | --- |
| Hostel overview and rooms | Home and Hostel | Hostel, building, floor, room and bed registry |
| Student room allocation | Hostel → Students | Existing active enrollment and allocation |
| Hostel attendance | Attendance | New daily session observations. The earlier daily register remains separate |
| Guardian leave requests | Requests | Existing hostel leave request with separate guardian and school decisions |
| Gate pass departure and return | Requests → Student movement | Existing gate pass with verified guardian, release time and employee return |
| Parent accommodation and leave views | Transport & Hostel | Linked resident, consent, and published notices |
| Central inventory | More → Central inventory | Inventory issue request and request line, approved in central inventory |
| Fees | More → Hostel fees | Existing invoice lines whose configured category codes start with HOSTEL or MESS |
| Staff self-service | More → My Workspace | Existing employee account, attendance, leave, documents and tasks |
| Settings and notifications | More | Existing app theme, settings, and notification center |

The website had no complete independent workspaces for shift handover, meal operations, or inspections. Phase 12 adds workflow registers for those and for housekeeping, maintenance, visits, complaints, discipline, welfare, emergency reporting, activity schedules and the notice board.

## Data and access

Migration `20270503000100_hostel_warden_workspace` adds staff assignments, operational records, append-only record events and session observations. The four tables enforce school isolation through row-level policies. A warden needs a staff assignment at hostel, building or floor level. Administrators assign a staff member with an active employee account through Hostel → Assign warden on web. A floor assignment includes the building. Administrator grants and branch scope are enforced in the same authorization transaction as record access. There is no automatic conversion of branch-wide access to a hostel assignment because the prior data did not encode those assignments.

For an authorized rollout, regenerate the Prisma client and apply the migration to the intended environment. Synchronize the stored catalog and default role grants using the existing `pnpm --filter @arclivo/permissions seed` procedure with that environment's migrator account. The persisted grant catalog and assignment records are both required. The seed procedure also refreshes authorization cache versions.

Use school admins to review complaints escalated outside the assigned warden. Confidential welfare, medical and discipline records are filtered by dedicated permissions. In-app alert titles and bodies contain no resident names or incident details. Attachments are private JPG, PNG and PDF files up to 3 MB. The server verifies a record's permissions for both upload and preview.

## Workflows

- Hostel → Rooms creates rooms and beds in the existing registry. Hostel → Students searches eligible students, allocates a bed, confirms physical arrival, transfers beds, and records final clearance. A temporary transfer reserves the permanent bed and keeps transfer history. A return restores the permanent bed in the same transaction.
- Attendance records separate observations by date and session. Night roll call shows present, absent, leave, outpass and pending totals. Camera scans resolve an active school student card against the assigned hostel. The warden confirms the attendance decision separately. Version checks prevent a delayed draft from overwriting a newer observation.
- Requests supports warden-initiated guardian consent and the existing guardian-originated leave request. Parent decisions use a verified guardian account and the request's current dates. School approval follows guardian consent. An approved leave can produce one digital gate pass. Release checks the authorized time window, verified pickup identity, and any active departure. Return is handled by a linked employee. Completion of hostel clearance is separate from an outing.
- Operational registers use an explicit state transition and an append-only activity entry for each action. Visitor check-in requires prior approval and identity confirmation. Publishing a menu or notice requires approval. A handover has a named receiver who acknowledges it. An emergency can queue an in-app alert for authorized administrators and move from submitted to acknowledged to resolved. In-app queuing does not certify delivery or dispatch.
- Native offline mode allows selected attendance observations and operational drafts in SecureStore when school policy enables them. Drafts are scoped by school, branch and account. Synchronization is explicit and preserves conflicts for review. Approval, departure, guardian verification and sensitive records require an online session. PWA drafts are unavailable.

## Verification checklist

| Area | Evidence or known gap |
| --- | --- |
| Mobile app and shared services | Mobile regression run covers the existing route and employee workspace suites. Domain and service tests exercise state transitions, authorization, identity checks, conflict handling, and failed clearance. See the verification log below for counts. |
| Database | Prisma schema validation and isolated Postgres migration smoke checks. The migration smoke checks use minimal synthetic versions of referenced tables and verify actual policy enforcement and persistence. |
| Authentication and real data | Existing workspace authentication and school feature gates are reused. An authenticated test installation with the complete school database is needed to verify all 50 requested end-to-end workflows. |
| Android | Expo export builds Hermes JavaScript. APK, camera, and physical-device verification have separate gates. |
| iPhone | Responsive web workspace with safe-area navigation uses the existing school PWA distribution. Real Safari installation, PWA launch, camera scanning and offline coverage remain open. |
| Hindi and English | Navigation, operational forms and primary statuses support both languages. Existing back-end messages and some status codes still require localization. |
| Theme and layouts | Native workspace uses shared theme colors, touch targets, and safe-area primitives. Web uses portal theme tokens. Browser and device visual evidence remains open. |
| Finance and stock | Fee reads and central stock requests are implemented. Per-category balances, stock issue/return, room-level stock allocation, and inventory transfers remain open. |
| Attendance and movement | Session observations and manual return are implemented. Session lock administration, attendance correction approval, scanned gate-pass validation and printable passes remain open. |
| Student portal, reception and other roles | Parent views are linked. School admins share the scoped hostel workspace. Student self-service expansion, receptionist visitor synchronization, and principal or coordinator workflow integration remain open. |
| Records and exports | Occupancy reports and web CSV are available. Reports by date, hostel and resident across all modules, Excel/PDF export and complete workflow history on both platforms remain open. |
| Notifications | In-app consent, staff assignment/handover and emergency queueing are available. Push delivery and read receipt verification, emergency test channel, and external communications are open. |
| Additional operational detail | Basic registers are available. Individual meal scanning and forecasting, automatic absence follow-up, transfer requests awaiting approval, comprehensive medical referral routing and full final-clearance approvals remain open. |

## Reproduction commands

```powershell
pnpm db:validate
node scripts/qa/hostel-phase12-migration.mjs
node scripts/qa/hostel-phase12-responsive.mjs
pnpm exec vitest run --maxWorkers=2 packages/operations/tests tests/qa/phase12-hostel-backend.test.ts tests/qa/phase12-hostel-permissions.test.ts apps/web/src/features/operations/HostelWardenWorkspace.test.tsx
pnpm --filter @arclivo/mobile test --maxWorkers=2
pnpm --filter @arclivo/mobile typecheck
pnpm --filter @arclivo/mobile export:android --max-workers 1
pnpm db:generate
pnpm --filter @arclivo/web build
```

## Verification log

| Check | Result |
| --- | --- |
| Previous Android and shared mobile suites | 449 tests passed in 44 files. See `artifacts/phase12-mobile-regression-limited.txt`. |
| Operations, permission registry and web UI | 110 tests passed in 11 files, including 31 dedicated hostel tests. See `artifacts/phase12-verification.txt`. |
| Final targeted changes | 18 focused backend, permissions and UI tests passed after the bed capacity guard. See `artifacts/phase12-release-final.txt`. |
| Prisma model validation | Passed with existing SetNull relation warnings. See `artifacts/phase12-schema-final.txt`. |
| Migration in isolated Postgres | Passed. The test persisted an observation under the application role, rejected a duplicate session entry and denied cross-school reads and writes. See `artifacts/phase12-postgres.txt`. |
| Mobile type checking | Remaining TS2322 in the pre-existing transport HMAC file. See `artifacts/phase12-mobile-typecheck-final.txt`. |
| Android Expo export | Passed with a Hermes Android bundle. See `artifacts/phase12-android-export.txt`. |
| Debug APK and production web builds | Gradle offline could not resolve the Foojay toolchains plugin. The network retry and full web production build were stopped after prolonged dependency resolution and compilation. Neither build produced release evidence. Full Prisma client generation also failed to finish on this machine. |
| Full end-to-end verification | 0 of 50 workflows were verified against an authenticated full-stack school installation. Unit, mocked UI and isolated migration checks do not count toward that total. |

Overall release state is **partially implemented and verified**. No production data, real emergency recipients, or physical devices were used. The unit and regression totals are separate from release coverage. The complete 50-workflow acceptance matrix remains open.
