# Company Information & Security Capability Registry

**Sources:** `apps/web/src/features/marketing/company/company-registry.ts` & `apps/web/src/features/marketing/trust-center/security-capability-registry.ts`  
**Audit Date:** 15 December 2026

## 1. Approved vs Pending Company Identity Fields

| Key | Status | Public Output / Governance Decision |
|---|---|---|
| `organization` | `VERIFIED_PUBLIC` | `ArclivoLabs · Arclivo School Cloud (The Connected Campus)` |
| `package-scope` | `VERIFIED_PUBLIC` | `com.arclivolabs.school.<school_code> (Architecture Preview)` |
| `inquiry-channel` | `VERIFIED_PUBLIC` | Public inquiry routing at `/contact` |
| `legal-entity-fields` | `PENDING_APPROVAL` | CIN, registered office address, and executive leadership bios intentionally omitted pending business sign-off |
| `team-headcount` | `PENDING_APPROVAL` | Founding year, team headcount, and unapproved customer logos intentionally omitted |

## 2. Security Capability Registry States (`/security`)

| Code | Capability | Verified Status | Notes |
|---|---|---|---|
| `SEC-01` | Multi-Tenant PostgreSQL Row-Level Security | `VERIFIED` | Non-superuser runtime pattern verified in isolation unit/migration suites; staging DB migration execution remains environment-gated. |
| `SEC-02` | Session Governance, Role Scoping & Recovery | `IMPLEMENTED` | Enforced via `@arclivo/auth` & `@arclivo/permissions`; enterprise SAML SSO intentionally unclaimed. |
| `SEC-03` | Server-Verified RBAC & Teacher Class Scopes | `VERIFIED` | Role-boundary test coverage verified across staff, teacher, student, parent, and accountant contexts. |
| `SEC-04` | Private Student Document Vault vs Public Website Media | `IMPLEMENTED` | Private files routed via signed authorized handlers separate from public media. |
| `SEC-05` | SSRF Defense on Public Website Audits & Fetches | `VERIFIED` | Protocol, IPv4/IPv6 CIDR, DNS resolution, port, and redirect revalidation verified in `website-audit.service.test.ts`. |
| `SEC-06` | Android Signed APK & Safari iPhone PWA Boundaries | `PARTIALLY_IMPLEMENTED` | Branding & manifest engines verified; dedicated Android APK signing runner awaits infrastructure commissioning. |
