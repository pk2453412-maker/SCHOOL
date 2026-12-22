# 18 — Phase 3 Remaining Work & Hardware Gates (HR Mobile)

1. **Live Isolated QA Execution (`scripts/qa/hr-phase2-erp.mjs`):** Run once Docker Desktop starts (`arclivo-qa-qa-postgres-1` on `55433`, `arclivo-qa-qa-redis-1` on `56380`, isolated port `3005`). Verifies 20 HR APIs, 7 connected role dashboards, 2 RBAC boundaries, and Web↔Android report parity.
2. **Physical Device & Build Verification:** Branded Android APK build (deferred by host RAM `~2.74 GB` free), Android Emulator/device smoke test, and real iPhone Safari PWA verification.
3. **Native File/Camera Adapters & PDF Preview:** Wire `expo-document-picker` / `expo-image-picker` for employee document uploads, native `expo-print` / `expo-sharing` for ID card/certificate/payslip printing, and inspect generated fictional PDF layouts visually.
4. **Remaining Deep Web-Only Forms:** Employee edit form, salary structure creation/assignment UI, vacancy creation & interview scheduler, candidate-to-employee conversion sheet, performance review & training entry screens, contract renewal, exit clearance checklist toggle.
5. **Payment/Bank Safety:** Live salary disbursement remains strictly disabled (`assertLiveBankTransferExecutionAllowed(true)` throws) and stays inside maker-checker Web ERP.
