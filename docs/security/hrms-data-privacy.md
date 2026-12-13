# HRMS Data Privacy & Access Control

- All 40 HRMS PostgreSQL tables enforce `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` bound to `app.current_school_id` (`20261221000100_hrms_employees_recruitment`).
- Branch admins and scoped staff only inspect employees belonging to their authorized branches (`assertEmployeeBranchAuthorized`).
- Employee directories, global search (`employees`/`teachers`), and organization charts explicitly omit salary, banking, home addresses, and confidential HR documents.
- Audit log events (`recordHrmsAudit`) strictly forbid `password`, `secret`, `token`, `credential`, `payment`, `student`, and `staff` keys in metadata.
