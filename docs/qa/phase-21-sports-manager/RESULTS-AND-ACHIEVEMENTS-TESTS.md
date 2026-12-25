# Phase 21 — Results, Sports Achievements & Competitions Tests

**Scope:** Implemented achievement & event workflows (`StudentCertificateType.SPORTS_ACHIEVEMENT`, `PublicAchievement`, public `SPORTS` events, and `student-docs-cards-certs.service.ts`), plus honest `NOT APPLICABLE` accounting for absent match/fixture scoring tables.

---

## 1. Executed & Audited Test Matrix

| Case ID | Scenario | Enforced Rule / Code Check | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **SP-RES-01** | Draft and block premature issuance of `SPORTS_ACHIEVEMENT` certificate | `transitionStudentCertificate(certId, { action: "ISSUE" })` rejects `DRAFT` certificates with `409 APPROVAL_REQUIRED` | `tests/qa/phase21-sports-manager-backend.test.ts` | **PASS** |
| **SP-RES-02** | Approve then issue `SPORTS_ACHIEVEMENT` certificate PDF | `APPROVE` moves `DRAFT -> APPROVED`; subsequent `ISSUE` writes private PDF artifact under `STORAGE_ROOT` and transitions to `ISSUED` | `tests/qa/phase21-sports-manager-backend.test.ts` | **PASS** |
| **SP-RES-03** | Android student detail screen includes `SPORTS_ACHIEVEMENT` option & displays issued serial | `STUDENT_CERT_TYPES` in `apps/mobile/app/(leadership)/students/[id].tsx` lists `"SPORTS_ACHIEVEMENT"`, renders `SPORTS ACHIEVEMENT` chip in `Issue Certificate` bottom sheet, and displays issued `CERT-2026-0001` | `apps/mobile/tests/phase21-sports-mobile.test.tsx` (1/1 PASS) | **PASS** |
| **SP-RES-04** | Public CMS sports achievements & sports events default to `DRAFT` until published | `apps/web/src/server/cms/cms.service.ts` defaults new `PublicAchievement` records to `'DRAFT'::"CmsContentStatus"` | `apps/web/src/server/cms/cms.service.ts` (code inspection) | **PARTIALLY VERIFIED** (live DB blocked) |
| **SP-RES-05** | Tournament brackets, match fixtures, scores, standings & competition result publication | Audited `packages/database/prisma/schema.prisma`: no match/fixture/scoreboard tables exist in product | — | **NOT APPLICABLE** |
| **SP-RES-06** | Live PostgreSQL certificate numbering & CMS achievement publishing | Real DB & public website verification | Unavailable (Docker PostgreSQL engine absent on host) | **BLOCKED** |
