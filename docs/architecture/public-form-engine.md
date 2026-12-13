# Public Form Validation & Anti-Abuse Engine

## Architecture
Public intake forms (`/api/v1/public/forms/[formKey]`, `/submit`, `/upload`, `/api/v1/public/applications/status`) run inside Next.js API routes guarded by `apps/web/src/proxy.ts` and `apps/web/src/server/cms/admissions-intake.service.ts`.

## Implemented Defenses
1. **Verified Tenant Attribution**: `resolveVerifiedPublicSchoolContext` resolves `schoolId` strictly from `x-arclivo-public-hostname` via `resolvePublicDomain`. Client request bodies cannot specify or override `schoolId`.
2. **Honeypot Validation**: `assertHoneypotEmpty` rejects populated hidden `website_hp` trap inputs.
3. **Burst Rate Limiting**: `checkPublicSubmissionRateLimit` caps per-IP submission bursts across intake submission, upload, and tracking status verification endpoints (`HTTP 429`).
4. **Idempotency Digests**: `buildSubmissionIdempotencyKey` hashes `(schoolId, formKey, sortedPayload)` to prevent duplicate submission rows on repeated retries.
5. **Sensitive Field Blocklist**: `assertSafeAdmissionFormFields` blocks custom field keys matching high-risk identity/financial patterns (`aadhaar`, `ssn`, `passport`, `nationalId`, `panNumber`, `bankAccount`, `ifsc`, `creditCard`, `medical`, `religion`, `caste`).
6. **Binary File Inspection**: Uploaded applicant PDFs/images are verified via `inspectUploadedFileSignature` magic bytes rather than trusting MIME headers alone.
