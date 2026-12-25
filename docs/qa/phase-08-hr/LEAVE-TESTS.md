# Leave tests

HR mobile leave and approvals surfaces are covered by existing workflow component tests. Attendance/leave report service and HRMS domain modules are source-present; no isolated PostgreSQL test was run for application submission, authorization, approval/rejection, accrual, balance updates, holidays or cross-role visibility.

Leave policy values were not invented or changed. Full leave lifecycle is **not verified** until tested with an isolated database and synthetic employee identities.
