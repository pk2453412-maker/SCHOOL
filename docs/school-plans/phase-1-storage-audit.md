# School storage by subscription price

Phase 1 covers the source at `fcd801f`. It inventories file writes, plan limits and usage reporting. No customer files, live subscriptions, server capacity or production database were inspected. No prices, limits or runtime behavior changed.

## Five phases

| Phase | Deliverable | Completion check |
| --- | --- | --- |
| 1. Storage audit | Map plan configuration, write paths, accounting and gaps. | Record reproducible source counts and run existing related tests. |
| 2. Shared quota and upload rules | Resolve each school's allowance, measure usage, handle concurrent uploads and integrate all chargeable write paths. | An upload that exactly fills the quota succeeds. One extra byte fails. Parallel writes cannot overspend. Failed writes release capacity. |
| 3. Admin and owner controls | Extend Custom plan with included capacity, a school-specific allowance and dated bonuses. Show usage by category, remaining space and warnings on web, PWA and mobile. | Owners see only their school. Authorized admins can preview and audit changes. All views agree. |
| 4. Paid storage | Add storage packs to billing with quantity, price, payment verification, renewal, expiry, refunds and downgrade rules. | One paid purchase activates once, including after retries. Expiry preserves existing files. |
| 5. Verification and rollout | Test tenant isolation and all clients, reconcile existing usage, verify recovery, monitor physical capacity and assess object storage. | Compare usage before enforcement, resolve discrepancies, test rollback and restore, then roll out gradually. |

This inventory describes the pre-enforcement revision. See [Phase 2 quota rules](phase-2-storage-quota.md) for the subsequent changes.

## Existing plan and billing data

- [Plan validation](../../packages/billing/src/validations/catalog.ts) accepts `limits.storageBytes` as a nonnegative integer string or null. The key can also be absent. Consumers interpret those cases differently.
- [Demo seed](../../packages/database/prisma/seed.ts) defines draft monthly examples of ₹499 for 2 GiB, ₹999 for 10 GiB and ₹2,499 for 25 GiB. They are development examples. No commercial rates were selected.
- [Custom plan billing](phase-4-billing.md) supports a negotiated recurring amount. The builder has no dedicated storage adjustment. A price discount alone should leave included storage unchanged.
- [Database models](../../packages/database/prisma/schema.prisma) include FileAsset, UsageCounter, UsageReservation, BillingAddOnCatalog and BillingSubscriptionAddOn. The [invoice service](../../apps/web/src/server/platform/platform-billing.service.ts) includes add-on quantities and prices. The add-on rows have no dedicated bytes-per-pack or storage entitlement period.
- [School directory provisioning](../../packages/database/src/provisioning/storage-reconciliation.ts) retries directory creation. It does not measure files on disk or reconcile billed bytes.

## File writes at the audited revision

The server scan found **29 direct writeFile calls in 21 files**. These are source locations, including generated files and shared helpers. A single upload can create multiple files. The scan also found 13 Prisma create calls and 14 SQL insert statements for file assets. Statements and physical files have different counts because some inserts cover multiple outputs and replacements update existing rows.

Paths below are relative to [the web server](../../apps/web/src/server). “No plan check found” means the reviewed write path lacked a shared school storage allowance check. Separate permission, file type and individual size controls may still apply.

| Source | Writes | Observed behavior |
| --- | ---: | --- |
| `school/website-media.service.ts` | 1 | Writes sanitized bytes before the transaction checks the plan. Deletion marks the row deleted and suppresses unlink errors. A physical file can remain after logical deletion. |
| `school/website-media-v2.service.ts` | 1 | Replacement checks positive size growth and overwrites the file before updating metadata. Read the old size under the same lock and plan for rollback. |
| `cms/admissions-intake.service.ts` | 1 | Checks website quota before writing the attachment. |
| `students/student-docs-cards-certs.service.ts` | 3 | Document upload reads active assets and plan limits separately without the website quota lock. Query errors fall back to zero usage or missing limits. Two generated PDF paths lack that check. |
| `students/student-document-studio.service.ts` | 7 | Image and paired PDF/PNG outputs. No plan check found. Account for the full output set before writing. |
| `students/student-import-export-reports.service.ts` | 1 | Writes a private export and audit event without a corresponding FileAsset insert in this path. Decide retention and accounting before charging. |
| `lms/lms-auth.ts` | 1 | Counts active school assets across modules against a fixed 5 GiB. Passes zero as daily usage. A 2 GiB plan can exceed its allowance and a 10 GiB plan can be blocked early. |
| `academics/academics-auth.ts`, `attendance/attendance-auth.ts`, `hrms/hrms-auth.ts` | 3 | Shared disk helpers with metadata created by callers. No plan check found. |
| `analytics/reports.service.ts`, `communication/communication-auth.ts`, `examinations/examinations-auth.ts`, `finance/finance-auth.ts`, `payroll/payroll-auth.ts` | 5 | Generated reports and attachments create assets. No plan check found. |
| `operations/driver-extended.service.ts`, `operations/hostel-files.service.ts`, `operations/transport-ops-extended.service.ts` | 3 | Both SQL and Prisma writes. No plan check found. |
| `platform/platform-support.service.ts`, `platform/school-documents.service.ts`, `school/school-support.service.ts` | 3 | School-linked support and company files. No plan check found. Decide which party pays for platform-created files. |

## Why totals can disagree

| Reader | Measurement |
| --- | --- |
| [Website quota](../../apps/web/src/server/school/website-entitlements.ts) | Sums ACTIVE and UPLOADING for the whole school. A school and resource transaction lock serializes cooperating checks. The helper also requires website access, so it cannot directly serve other modules. |
| [School control](../../apps/web/src/server/platform/school-control.service.ts) | Counts ACTIVE and UPLOADING. |
| [Platform storage details](../../apps/web/src/server/platform/system-control.service.ts) | Groups ACTIVE assets by category. Schools with no active assets have no usage row. |
| [Dashboard](../../apps/web/src/server/dashboard/dashboard.service.ts) | Prefers the storage usage counter when present, otherwise sums ACTIVE and UPLOADING. A stale counter can mask newer uploads. |
| [Billing reservations](../../apps/web/src/server/school/school-billing.service.ts) | Generic reserve and resolve endpoints maintain counters. No calls from the audited file writers were found. The reserve operation takes a lock and sets a ten-minute expiry. Verify resolution and expiry handling before reuse. |

## Decisions and tests for later phases

1. **Define included storage independently of discounts.** Proposed allowance equals the school's agreed base (or plan default) plus active bonuses and paid pack quantities times bytes per pack. Use integer bytes and explicitly label GiB (1,073,741,824 bytes). Keep zero, missing, unlimited and lookup failure distinct. Inventory existing schools with missing limits before enabling enforcement.
2. **Agree on chargeable files.** Count a stored object once across all branches and references. Separate active bytes from in-flight reservations and count an upload only once. Track failed deletions, quarantine, temporary exports, backups and physical disk usage separately. Decide how to treat generated documents and support attachments.
3. **Use one server decision per write.** Preserve module permissions, derive the school from authorized context and check actual output bytes. Cover parallel uploads, paired outputs, replacement, retry, rollback, aborted reservations and repeated deletion. A failed lookup must never silently grant capacity.
4. **Protect existing data.** Test a downgrade or expired pack with usage above the new allowance. Prevent additional growth, preserve authorized reads and allow cleanup. Confirm expired trials and pending payments cannot grant paid storage. Test identical operations in two schools to catch cross-school accounting errors.
5. **Validate before selling.** Compare asset sums with counters and measured disk usage in an authorized environment. Check storage, backup and transfer costs before publishing rates. Verify payment retries, cancellation, refunds, alert thresholds and consistency across clients.

## Reproduce the baseline

From the repository root in PowerShell, run the following read-only source scan. Sum the final count column for each pattern. The scan covers direct calls in web server TypeScript, excludes QA and unit tests, and cannot establish full runtime coverage or detect every indirect writer.

```powershell
$scope = @('apps/web/src/server', '-g', '*.ts', '-g', '!*.test.ts', '-g', '!**/qa/**')
rg --count-matches '\bwriteFile\(' @scope
rg --count-matches 'fileAsset\.create\(' @scope
rg --count-matches 'INSERT INTO .file_assets.' @scope
rg --count-matches 'assertWebsiteStorageQuota\(tx,' @scope
```

The four totals were 29, 13, 14 and 3 respectively. The last pattern counts only calls to the website helper.

```powershell
pnpm exec vitest run packages/storage/src/index.test.ts packages/lms/tests/lms.test.ts apps/web/src/server/school/website-entitlements.test.ts packages/billing/src/billing-engine.test.ts
```

All 27 tests passed across four files. These tests cover existing storage utilities, LMS policy, website entitlement and billing behavior. Cross-module quota enforcement, production usage and payment activation remain unverified.
