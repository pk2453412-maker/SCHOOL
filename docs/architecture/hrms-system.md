# Phase 18 HRMS Architecture Overview

Arclivo School Cloud maintains one centralized, multi-tenant Human Resource Management System (HRMS) across all schools inside `packages/hrms`, `packages/database/prisma/migrations/20261221000100_hrms_employees_recruitment`, and `apps/web/src/server/hrms/`.

## Core Modules

- **Master Identity (`employees`)**: Permanent personnel record decoupled from tenures, promotions, compensation periods, and ERP accounts.
- **Organization & Reporting**: School-configurable categories, departments (`hr_departments` with self/cycle guards), designations (`hr_designations` strictly decoupled from RBAC), and effective-dated `employee_reporting_assignments`.
- **Recruitment & Onboarding**: Requisitions, Phase 14 `job_openings` and `career_applications` sync, stage-validated pipeline (`recruitment_candidates`), scheduled interviews, private feedback, immutable snapshot PDF offers (`employment_offers`), atomic candidate-to-employee conversion (`SELECT ... FOR UPDATE`), and task checklists (`employee_onboardings`).
- **Compensation & Encrypted Banking**: Minor-unit salary structure templates, non-overlapping effective-dated `employee_compensations`, and AES-256-GCM encrypted `employee_bank_details`. Payroll calculation and statutory deductions remain deferred to Phase 21.
- **Lifecycle Governance**: Contracts, private VPS document storage & verification, performance reviews, training logs, promotions, branch transfers, exit clearances with school-scoped session revocation, revocable QR ID cards, 8 immutable certificates, and bulk CSV/XLSX import/export.
