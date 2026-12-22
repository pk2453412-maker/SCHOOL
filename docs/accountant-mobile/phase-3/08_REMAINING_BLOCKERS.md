# 08 — Remaining Blockers & Follow-Up Items

1. **Docker Desktop Offline (Phase 3 Live QA Script):**
   - `scripts/qa/accountant-phase3-qa.mjs` is written and ready, but Docker Desktop engine (`dockerDesktopLinuxEngine`) was not running during this turn.
   - Impact: Phase 2 live checks (`26/26 PASS` on `2026-12-21T11:57Z`) are verified; Phase 3's new live checks (CSV/XLSX/PDF export downloads, Student Ledger receipt `%PDF` fetch, negative/3-decimal payment API rejections, Librarian connected check) need one run once Docker Desktop starts.
2. **Host RAM Constraint (`2.74 GB` free of `15.47 GB`):**
   - Blocks fresh Gradle APK build, Android Emulator launch, and full `apps/web` `next build --webpack` / `tsc --noEmit` on this host.
3. **Physical Hardware & Native Adapters:**
   - Physical Android/iPhone device testing, camera QR/bill photo attachment (`expo-image-picker` upload adapter for `add-expense.tsx`), native `expo-print` / `expo-sharing` receipt printing, and thermal 80mm printer testing remain pending hardware access.
4. **Payment Gateway Sandbox Credentials:**
   - Razorpay/Cashfree sandbox keys are not configured in QA. HMAC signature verification and amount/merchant checks are unit-tested in `@arclivo/finance`.
5. **Unrelated Existing Repo Follow-Up (Teacher Portal — not touched in Accountant Phase 3):**
   - `packages/permissions/src/registry/permission-registry.ts` line 1029 `IMPLEMENTED` set still needs `school.parent_teacher_meetings.{view,manage}` added for Teacher PTM HTTP 200.
