Platform administration uses the verified platform membership context and
shared `AppShell`. The first implemented platform page is `/platform/roles`,
with versioned role templates, permission-checked assignments, recent-MFA
requirements, and audited assignment history. `/platform/support-access`
provides independently approved, time-limited, low-risk read grants. Tenant
data operations must use the scoped support transaction wrapper; no student or
staff business services currently consume those grants. Other platform modules
remain unavailable until their permissions and business services are
implemented.
