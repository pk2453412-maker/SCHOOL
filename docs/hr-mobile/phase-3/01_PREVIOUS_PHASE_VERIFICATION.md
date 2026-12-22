# 01 — Previous Phase Verification & Phase 3 Bug Audit

**Date:** 2026-12-21  
**Scope:** Complete HR Mobile Workspace (`apps/mobile/app/(hr)/`) + reused leadership/employee screens inside the existing shared school app (**NO separate HR APK**).

## Bugs Found & Fixed in Phase 3
| Bug ID | Severity | File | Root Cause | Fix | Retested |
| --- | --- | --- | --- | --- | --- |
| **BUG-HR-P3-ENUM01** | **P1** | `add-employee.tsx`, `hr-api.ts` | Sent `"CONTRACT"` instead of backend schema `"CONTRACTUAL"` (missing `"TEMPORARY"`, `"OTHER"`) | Aligned to exact `employmentTypes` enum in `packages/hrms/src/types/index.ts` | **FIXED & RETESTED** |
| **BUG-HR-P3-ENUM02** | **P1** | `document-issue.tsx`, `hr-api.ts` | Offered nonexistent `SERVICE_CERTIFICATE`, `TRAINING_CERTIFICATE`, `APPRECIATION_CERTIFICATE` | Aligned to exact 8 `employeeCertificateTypes` enum values | **FIXED & RETESTED** |
| **BUG-HR-P3-ENUM03** | **P1** | `lifecycle.tsx`, `hr-api.ts` | Sent `"CONTRACT_END"` / `"MUTUAL_SEPARATION"` instead of `"CONTRACT_ENDED"` / `"OTHER"` | Aligned to exact `employeeSeparationTypes` enum values | **FIXED & RETESTED** |
| **BUG-HR-P3-PAY01** | **P1** | `apps/mobile/app/(leadership)/payroll.tsx` | Used floating-point `Number(minor)/100` & `Number(entry.netPayMinor)` | Switched to exact `BigInt` sum + `formatMinorMoney()` (`useHrLocale()`) | **FIXED & RETESTED** |
| **BUG-HR-P3-VAL01** | **P2** | `shifts.tsx` | No `HH:MM` 24-hour validation or grace minutes range check | Added `/^([01]\d|2[0-3]):[0-5]\d$/` and `0–120` grace check | **FIXED & RETESTED** |
| **BUG-HR-P3-VAL02** | **P2** | `add-employee.tsx` | No email format validation on Step 1 | Added client email validation before advancing to Step 2 | **FIXED & RETESTED** |
| **BUG-HR-P3-I18N01** | **P2** | `hr-locale.ts` | 15 missing Hindi labels for Phase 2 screens (`Portrait`, `Landscape`, `Transfer / Promotion`, `Separation`, etc.) | Added all 15 Hindi strings | **FIXED & RETESTED** |
| **BUG-HR-P3-QR01** | **P1 (Open — Backend PDF)** | `packages/hrms/src/documents/pdf.ts:21` | `drawQrVectorMatrix` draws a 15×15 deterministic SHA-256 visual grid, **not** an ISO/IEC 18004 Reed-Solomon scannable QR code | **DOCUMENTED HONESTLY** (did not alter shared PDF layout unprompted; tracked for backend QR encoder upgrade using `qrcode`) | **OPEN** |
