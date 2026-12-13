# Communication Consent, Suppression & Opt-Out Governance

- **Purpose-Specific Eligibility**: `evaluateRecipientEligibility` separates `EMERGENCY`, operational (`ATTENDANCE`, `FEE_FINANCE`, `EXAM_RESULT`, `LMS_HOMEWORK`, `OPERATIONS_TRANSPORT`, `ANNOUNCEMENT`), and `PROMOTIONAL` purposes. Available phone numbers do not authorize promotional sends (`GRANTED` required).
- **Immutable Audit Trail**: Every consent change writes a `ConsentHistory` ledger entry guarded by database delete/update prevention triggers.
- **Automatic Bounce & Opt-Out Suppression**: Hard bounces and complaints processed via webhooks auto-populate `comm_suppressions` and block future non-emergency external sends.
