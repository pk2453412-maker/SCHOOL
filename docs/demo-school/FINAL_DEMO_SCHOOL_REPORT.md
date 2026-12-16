# Arclivo School Cloud — Local Demo Report

**As of:** 2026-12-16  
**Status:** Sunrise Public School is provisioned locally. The owner workflow is usable for school administration, student/guardian records, staff records, subscription, fees, and a school-created support ticket. Role-specific student, parent, teacher, and support-agent journeys remain incomplete.

## Environment and migrations

- Local app: [http://localhost:3000](http://localhost:3000)
- Sign in: [http://localhost:3000/login](http://localhost:3000/login)
- PostgreSQL: loopback `127.0.0.1:55432`, database `arclivo_school`.
- `pnpm db:status`: **61 migrations found; database schema is up to date**. No production database was accessed.
- The app was started with the local `.env.local` configuration. Demo passwords remain only in ignored `.env.local-demo-accounts`; no secret is copied into these reports.

## Provisioning and school data

| Item | Verified local state |
|---|---|
| School | Sunrise Public School, code `SPS-DEMO-001`, slug `sunrise-demo` |
| School ID | `1e48b4a8-63b9-405a-a76b-d14ab857fdc9` |
| Branches | Main Campus (`MAIN`) and East Campus (`EAST`) |
| Academic session | 2026–2027 (`2026-27`) |
| Main Campus academics | 15 grade levels/classes, 30 sections, 17 subjects |
| Students | 500, enrolled in the active session at Main Campus |
| Guardians | 500 guardian profiles and 500 linked student relationships |
| Employees | 20 total: 15 teachers and 5 management/administrative employees |
| School website | `modern-premium` template, 20 draft pages, unpublished |
| Subscription | Local zero-charge 30-day trial through 2027-01-15; no gateway charge |

The School Owner account can authenticate through the real login API and its protected school APIs. The account is scoped to Main Campus; East Campus classes return `403` for this owner. No branch access was broadened.

## Connected fee workflow

- 500 active fee assignments and 500 issued December 2026 invoices at ₹3,500 each.
- Aarav Sharma has invoice `INV-000001`, locally marked paid with a verified demo cash record and receipt `REC-000001`.
- The remaining 499 invoices are outstanding (₹17,46,500 total).
- The payment record is clearly marked local demo/no money; no payment provider, bank, or external gateway was called.

## Support workflow

- A school-side request created support ticket `TKT-000001` (status `NEW`) through the authenticated support API.
- Authenticated ticket list and detail APIs both returned the ticket after fixing Prisma field mappings and BigInt JSON serialization.
- Assignment, platform-agent reply, and resolution were not performed because no Support Executive test session was verified.

## Authentication and visual evidence

- School Owner API sign-in returned an authenticated session; MFA was not required for this local owner account.
- This run did not complete browser sign-in for Super Admin or other platform roles. No screenshots or recording were captured; the earlier user-provided screenshots are not evidence of the current app state.
- The school ERP and self-service routes are listed in [Owner Walkthrough](OWNER_WALKTHROUGH.md). Student, parent, teacher, and employee routes require their own accounts and were not verified with role-specific sessions.

## Verification results

- Focused provisioning, permission, wizard, auth-validation, finance, support, and serialization run: **18 passed; 3 skipped** across 7 files.
- Database suite: **34 passed; 31 skipped** across 26 files.
- Security suite: **30 passed** across 5 files.
- TypeScript: web, database, auth, permissions, and finance package checks passed.
- Workspace lint passed with **0 errors** and existing warnings.
- `pnpm build` initially exceeded the default ~4 GB Node heap. Retried `pnpm --filter @arclivo/web build` with a 6 GB heap; Next.js compiled successfully, completed TypeScript, generated all 327 static pages, and exited with code 0.

See [Bug Fix Report](BUG_FIX_REPORT.md), [Demo Data Summary](DEMO_DATA_SUMMARY.md), [Website Report](SCHOOL_WEBSITE_REPORT.md), and [Remaining Blockers](REMAINING_BLOCKERS.md) for detail.
