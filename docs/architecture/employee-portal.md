# Employee portal

Implemented routes: `/portal/employee`, `/portal/employee/attendance`, `/portal/employee/leave`, `/portal/employee/payslips`, and `/portal/employee/documents`.

The employee identity is resolved from the active `employee_account_links` row matching the authenticated user, school, and membership. Attendance is read-only and bounded by month. Leave GET returns the employee's configured leave types and own applications; POST accepts leave inputs only and derives employee, branch, school, and membership server-side in the same transaction. It delegates duration calculation, policy checks, balance reservation, approval routing, and audit logging to the existing leave service.

Payslip listing and PDF download use the existing payroll snapshot and private storage. The server filters to the linked employee even if the account also has staff payroll permissions; storage keys are never sent to the browser and download responses are private/no-store.

The document center lists the linked employee's non-archived private documents whose file assets are ready. Downloads re-resolve the active employee account link for the current school membership, require the requested document to belong to that employee, constrain storage to the employee's private storage namespace, allow only PDF/JPEG/PNG/WebP, return an attachment with `no-store` and `nosniff`, and audit the download. No storage key or employee ID is supplied by the client.

Profile correction, assigned tasks, assets, and internal communication are not implemented as self-service screens. No salary-access or private-download integration test ran in this environment.
