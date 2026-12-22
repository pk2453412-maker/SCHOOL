# 07 — Employee Management Workflows (Phase 03)

School Admin reuses the verified HR & Leadership employee stack without replacing or duplicating HR's workspace:
- **Employee & Teacher Directory (`app/(admin)/people.tsx`):** Segmented `Employees` tab with `All Staff` / `Teachers Only` filter, server-side search, status filter, and pagination (`GET /api/v1/school/employees`).
- **Employee Profile (`app/(leadership)/employees/[id].tsx`):** Employment details, department, branch, joining date, teaching assignments, restricted compensation/bank summary (permission-gated), ID cards & certificates, plus shortcuts to `Issue ID / Cert` (`/(hr)/document-issue`) and `Transfer / Exit` (`/(hr)/lifecycle`).
- **Employee Onboarding:** Accessible via `+ Add Employee` chip on People tab → `/(hr)/add-employee` and `/(leadership)/hr-onboarding`.
- **Departments & Designations:** Accessible from `Manage` tab → `/(hr)/departments` (permission-gated).
- **Employee ID Cards & Certificates:** Accessible from `Manage` & `Documents` tabs → `/(hr)/documents` and `/(hr)/document-issue`.
- **Note on HR boundary:** Full HR payroll processing, recruitment pipelines, and separation clearance stay isolated inside the HR / Phase 4 boundary without breaking existing links.
