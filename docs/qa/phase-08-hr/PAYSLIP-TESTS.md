# Payslip tests

The payroll domain test builds a payslip snapshot with synthetic employee/school values and renders a PDF buffer; it asserts the output begins with `%PDF`. This verifies document generation at domain level only.

Authenticated payslip listing, PDF download permissions, persisted payroll-to-payslip consistency, Website/PWA/Android parity and branded visual output remain unverified against an isolated database/device. No synthetic PDF screenshot was produced in this run.
