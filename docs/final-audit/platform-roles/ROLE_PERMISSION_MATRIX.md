# Platform role permission matrix

Counts below are the enabled grant counts observed for the six local demo role assignments at this audit checkpoint. Role templates also contain planned permissions. Planned permissions remain unavailable.

| Role | Role key | Enabled grants | Tested evidence | Current verdict |
|---|---|---:|---|---|
| Super Admin | SUPER_ADMIN | 96 | Demo sign-in identity was verified. Registry and local grant inventory inspected. | PARTIAL |
| Platform Admin | PLATFORM_ADMIN | 9 | Demo sign-in identity was verified. Registry and local grant inventory inspected. | PARTIAL |
| Billing Manager | BILLING_MANAGER | 8 | Demo sign-in identity was verified. A local plan list was previously smoke-visited. | PARTIAL |
| Sales Executive | SALES_EXECUTIVE | 6 | Demo sign-in identity and empty lead and analytics service reads verified. | PARTIAL |
| Support Executive | SUPPORT_EXECUTIVE | 1 | Demo sign-in identity and actual enabled grant count verified. Ticket permissions remain planned. | PARTIAL |
| Website Designer | WEBSITE_DESIGNER | 13 | Demo sign-in identity, zero assignments, denied designer-assign permission, and empty website scope verified. | PARTIAL |

## Main implemented permission areas

| Role | Main enabled areas |
|---|---|
| Super Admin | Broad platform administration, with privileged actions subject to their specific permission, scope, and second-factor checks |
| Platform Admin | School and branch viewing, domain viewing, subscription and plan viewing, support management, and mobile app viewing |
| Billing Manager | Subscription view and management, billing and plan views, invoice and payment access, payment recording, and refund request |
| Sales Executive | Lead view and management, demo booking, and sales analytics |
| Support Executive | Support-access grant entry point only |
| Website Designer | Website project and content work, website view and management, preview, SEO, redirects, analytics, and template viewing |

## Scope and security notes

- Every grant must match the requested permission key and its authorized scope. A regression test confirms that a website-view grant cannot authorize designer assignment or sales-lead access.
- Deny rules continue to take priority over allow grants.
- Website Designer has no active school website assignment in the local fixture set. Its empty scope is expected.
- Support ticket view, update, and close are planned permissions. The audit did not activate them or expose ticket controls.
- This matrix is local demo evidence. It does not prove production identity, tenant isolation, or deployment state.
