# Button, form, and interaction test matrix

No irreversible or external business action was submitted during this audit. This matrix separates controls that had direct evidence from controls that remain untested.

| Control group | Representative controls | Evidence | Status |
|---|---|---|---|
| Authentication | Email and password sign-in, second-factor step | Six local demo identities were signed in and their role profile identity was verified in the prior browser pass. | PASS |
| Role-aware navigation | Platform sidebar links and active page state | Several local admin routes and the role page were previously opened. Full per-role link traversal was not captured. | PARTIAL |
| Website list | Assigned website table and empty state | Website Designer returned zero assigned sites after the RBAC correction. | PASS |
| Website search and paging | Search field, filters, pagination | No search or page control interaction was recorded. | NOT_TESTED |
| School and branch operations | Create, edit, suspend, restore, branch actions | No mutation was submitted. | NOT_TESTED |
| Domain operations | Add, verify, activate, disable, disconnect | No domain mutation or external DNS check was run. | NOT_TESTED |
| Billing and subscriptions | Create or publish plan, invoice issue, payment record, refund, subscription changes | Three local draft plans were visible earlier. No financial mutation was submitted. | NOT_TESTED |
| Sales CRM | Create or assign lead, add activity, follow-up, book demo, onboarding | Lead list and analytics reads passed with zero local data. No write workflow was exercised. | PARTIAL |
| Support | Ticket assign, reply, resolve, close, attachments, grant or revoke access | Ticket permissions are planned. No ticket action or access grant was performed. | BLOCKED |
| White-label mobile apps | Create application, configure, build, release, download, bulk update | The create route now has a server-side permission check and the CTA is permission-gated. No application or build was created. | NOT_TESTED |
| Website editing and publication | Edit design or content, save, preview, submit review, approve, publish, rollback | No assigned website fixture was available. No content or publication mutation was performed. | BLOCKED |
| Data transfer | Import, export, upload, download | No file workflow was exercised. | NOT_TESTED |
| Common profile and settings | Profile, notifications, settings, search shortcut | Not exercised in this checkpoint. | NOT_TESTED |
| Responsive controls | Mobile navigation, dialogs, tables, forms, horizontal scrolling | Viewport automation did not complete. | NOT_TESTED |

BLOCKED means the feature is unavailable or lacks an eligible local fixture in this audit. It does not claim that the feature is defective.
