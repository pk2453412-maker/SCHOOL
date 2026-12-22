# 15 — Phase 3 Remaining Work & Hardware Verification Checklist

1. **Android APK Build & Live Device QA**: Rebuild branded APK when host RAM permits and capture screenshots for all 13 Accountant screens (`Home`, `Fees`, `Accounts`, `Reports`, `More`, `add-expense`, `add-income`, `refunds`, `journal-create`, `reconciliation`, `budgets`, `procurement`, plus linked `collect`, `ledger`, `payroll`).
2. **iPhone Safari PWA Verification**: Verify standalone manifest, safe-area padding, numeric keypad, and Hindi rendering on real iOS Safari.
3. **Camera Bill Capture & Receipt PDF Share/Print**: Wire native `expo-image-picker` / `expo-print` / `expo-sharing` adapters for bill attachments and A4/thermal receipt printing.
4. **Student ID QR Scanning**: Connect existing scanner route to jump straight to `/(leadership)/finance/ledger/[studentId]`.
5. **Payment Gateway Sandbox End-to-End**: Execute Razorpay/Cashfree sandbox test transactions (never live charges) once sandbox credentials are configured in QA.
6. **Full Web Production Build / `apps/web tsc --noEmit`**: Run on CI or higher-RAM host.
