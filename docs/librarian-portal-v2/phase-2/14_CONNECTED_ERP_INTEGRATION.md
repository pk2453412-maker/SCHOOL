# 14 — Connected ERP Integration

- **Shared authoritative backend**: Student Portal 2.0, Parent Portal 2.0, School Admin, and Librarian Desk all query the same `library_*` PostgreSQL tables through tenant-scoped Prisma transactions.
- **Role boundaries preserved**:
  - `LIBRARIAN` receives catalog, inventory, copy, circulation, overdue, acquisition receiving, stock verification, and library report access (`library.*` permissions).
  - `ACCOUNTANT` retains exclusive settlement, invoice, receipt, and waiver approval permissions (Librarian sees quote-only fine views).
  - `SCHOOL_ADMIN` / `PRINCIPAL` retain multi-role `SchoolPortalLayout` and existing library routes.
  - `STUDENT` / `PARENT` retain their isolated portals without gaining any library admin permissions.
- **Regression check**: Vitest ran Student, Parent, Employee, Teacher, and Librarian tests together (`23/23` files, `68/68` tests PASS).
- **Live cross-portal E2E status**: **BLOCKED** — dev PostgreSQL (`127.0.0.1:55432`) contains 0 seeded schools and QA Compose DB (`127.0.0.1:55433`) is offline.
