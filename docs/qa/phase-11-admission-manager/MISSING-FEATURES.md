# Confirmed gaps and unverified workflows

These gaps are not reported as working. The Phase 11 source audit did not find implementations that can safely be inferred from unrelated school modules.

## Missing admission workflows

- No admission-specific application/registration fee payment, sandbox checkout, payment verification, receipt or concession workflow.
- No Admission Manager document verification status, reason, correction request or resubmission API. Intake files are private uploads; converted student documents start as `PENDING` verification.
- No dedicated admission eligibility decision, interview scheduling/results, entrance examination/results, merit list, waiting list or seat/class capacity module.
- No public application draft/resume API. The public wizard keeps edits in component memory only.
- Form definitions are versioned, but the public wizard still uses fixed fields and does not render configured custom fields or select a configured form version.
- Conversion creates/links guardian information but does not provision a parent login or send an invitation.
- No admission letter/certificate or admission-specific fee receipt generation in the inspected Admission Manager flow.
- No Admission Manager native settings, document verification, interview or finance screens. Mobile supports a narrower review/convert path.
- No admission-specific cross-portal PostgreSQL integration fixture or public browser journey was available in this run.

## Runtime and deployment blockers

- The branch/session configuration migration is present but was not applied. Apply it only to the isolated QA database, then verify branch configuration and RLS behavior.
- No authenticated synthetic school account, public school fixture or applicant-safe evidence session was available. Public/portal runtime screenshots and end-to-end flows are therefore blocked.
- No Android emulator/device session was available; an export/build does not prove mobile runtime behavior.
- Web typecheck currently reports existing support and marketing/CRM type failures. The detailed web compile result is in `TEST-RESULTS.md`.

## Next work required for complete lifecycle coverage

Build documented payment, verification, correction, interview/exam, capacity and parent-account flows only after their school policy, permission and data model requirements are established. Do not treat a generic student fee/payment feature as an admission fee flow.
