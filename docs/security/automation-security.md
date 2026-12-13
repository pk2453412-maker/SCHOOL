# Automation Security Architecture

- **No Dynamic Script Execution**: `assertNoUnsafeExpressionCode` blocks `eval`, `Function`, `require`, `import`, `process`, `child_process`, `fs`, `exec`, and `spawn`.
- **Forbidden High-Risk Bypasses**: `FORBIDDEN_HIGH_RISK_ACTION_KEYWORDS` and `BLOCKED_TARGET_OPERATIONS` permanently block autonomous fund transfers, salary disbursements, self-refunds, final mark modifications, unapproved result releases, locked attendance edits, student release bypasses, permission elevation, and financial ledger deletions.
- **Variable Allowlisting**: Sensitive keys (`password`, `secret`, `token`, `apikey`, `salary`, `payroll`, `bank_account`, `bankAccount`, `ifsc`, `aadhaar`, `pan_number`, `medical`, `private_document`) are blocked via `assertNoSensitiveVariableKey`.
- **Immutable Audit Ledger**: PostgreSQL triggers prevent `UPDATE`/`DELETE` on `auto_execution_events`, `auto_execution_attempts`, `auto_approval_decisions`, `auto_execution_checkpoints`, and `auto_audit_events`.
- **Queue Secret Stripping**: `assertJobPayloadContainsNoSecrets` rejects secrets in BullMQ/Redis payloads.
