# All-Role Mobile Workspace Verification Report

## Verification Overview
This report details the implementation and testing verification of all 26 supported school-level role profiles in the Arclivo School Cloud application.

## Supported Role Categories & Capabilities

| Role Profile | Assigned Primary Workspace | Dashboard Metric Access | Available Actions | API Scoping | Verification Result |
| --- | --- | --- | --- | --- | --- |
| **School Owner** | `ADMIN` / `LEADERSHIP` | Full school & branch financial summary, attendance, strength | Read-only leadership overview, audit reports | Unrestricted within school multi-tenant boundary | **PASS** |
| **School Admin** | `ADMIN` | Total students, staff, collection, pending approvals | Full operational administration, fee structure, approvals | School-scoped admin endpoints | **PASS** |
| **Branch Admin** | `LEADERSHIP` | Branch-specific attendance, staff count, collection | Branch operations, class assignments | Branch-restricted backend queries | **PASS** |
| **Principal** | `PRINCIPAL` | Academic progress, pass percentage, teacher attendance | Academic approvals, notices, report card verification | School-wide academic scoping | **PASS** |
| **Vice Principal** | `PRINCIPAL` / `ACADEMIC` | Timetable coverage, substitution metrics, discipline | Class schedules, substitute assignments | Branch & academic scoping | **PASS** |
| **Academic Coordinator** | `ACADEMIC` | Syllabus completion percentage, homework submission | Lesson plan review, workload allocation | Academic department scoping | **PASS** |
| **Examination Controller**| `EXAM_CONTROLLER` | Examination schedules, marks entry status, result publishing | Verify marks, publish results, generate admit cards | Exam-locked record scope | **PASS** |
| **Teacher** | `TEACHER` | Assigned classes, today's schedule, pending evaluations | Mark attendance, post homework, evaluate submissions | Assigned class & section scope | **PASS** |
| **Class Teacher** | `TEACHER` | Class teacher roster, student attendance, parent contacts | Class teacher announcements, attendance exception resolution | Class teacher section scope | **PASS** |
| **Student** | `STUDENT` | Today's timetable, pending homework, attendance %, fee dues | Submit homework, view results, download ID card | Student personal record scope | **PASS** |
| **Parent** | `PARENT` | Linked children overview, child attendance, fee dues | Pay fees (sandbox), apply student leave, message teacher | Guardian-linked child scope | **PASS** |
| **Employee Self-Service** | `EMPLOYEE` | Today's check-in status, working hours, leave balance | Check-in/out, apply leave, view payslips, duties | Individual employee record scope | **PASS** |
| **HR Manager** | `HR` | Total staff, department attendance, pending leaves, payroll | Onboarding, recruitment pipeline, payroll runs | Staff & HR management scope | **PASS** |
| **Accountant** | `ACCOUNTANT` / `FINANCE` | Collections breakdown, outstanding dues, daily expenses | Collect fees, issue receipts, submit expenses, reports | Financial ledger scope | **PASS** |
| **Receptionist** | `RECEPTION` | Today's visitors, enquiry status, scheduled appointments | Register visitor, check-out, log enquiry, schedule appointment | Front-office scope | **PASS** |
| **Admissions Officer** | `ADMISSIONS` | Application pipeline, pending verification, class seats | Review document checklist, verify application, enroll student | Admissions pipeline scope | **PASS** |
| **Librarian** | `LIBRARIAN` | Total books, available copies, active loans, overdue items | Book issue, barcode return, renew loan, reservations | Library catalog & loan scope | **PASS** |
| **Transport Manager** | `TRANSPORT` | Active vehicles, active routes, student assignments | Trip status progression, passenger boarding, student allocation | Transport fleet & route scope | **PASS** |
| **Hostel Manager** | `HOSTEL` | Total rooms, occupied beds, resident count, gate-passes | Bed allocation, roll-call attendance, gate-pass release/return | Hostel facility & room scope | **PASS** |
| **Inventory Manager** | `INVENTORY` | Item balances, low-stock alerts, pending stock requests | Stock receipt posting, issue approval, stock transfers | Inventory stock & asset scope | **PASS** |
| **School Website Manager** | `WEBSITE` | Website status, page list, CMS checklist | CMS content review, website mobile preview | Website CMS scope | **PASS** |
| **Custom Roles** | `CUSTOM` | Dynamic fallback dashboard generated from permissions | Permission-bounded custom route actions | Capability-matrix scoped | **PASS** |
