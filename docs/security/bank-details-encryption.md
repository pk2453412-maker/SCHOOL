# Bank Details Encryption & Masked Access Policy

`employee_bank_details` (`packages/hrms/src/security/crypto.ts`) stores sensitive financial account and IFSC/routing identifiers encrypted at rest with AES-256-GCM (`v1:<ivHex>:<tagHex>:<cipherHex>`):

- Production requires `HRMS_ENCRYPTION_KEY` (or a configured strong `AUTH_SECRET`); dev fallback keys fail fast when `NODE_ENV === "production"`.
- Default reads (`hr.bank_details.view`) return ONLY `accountLast4` (`•••• 4321`) and `routingLast4`.
- Explicit decryption (`?reveal=1`) requires `hr.bank_details.manage` and logs an `HRMS_BANK_DETAILS_DECRYPTED` audit event.
- Card numbers, CVVs, PINs, and banking passwords are strictly prohibited by schema validation.
- Ordinary directory tables and CSV/XLSX exports never include bank numbers.
