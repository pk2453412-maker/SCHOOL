# 10 — Phase 2 Remaining Work (HR Mobile)

1. **Full Employee Profile Edit & Lifecycle Actions**: Add edit forms, transfer/promotion (`POST /api/v1/school/employees/[id]/transfer`), separation/exit clearance checklist, contract renewal, performance reviews, and training records.
2. **Native Document Uploads, ID Cards & Certificates**: Wire `expo-document-picker` / `expo-image-picker` for employee doc upload + verification PATCH, single ID card/certificate issuance POST + PDF preview.
3. **Attendance & Leave Depth**: Monthly employee attendance calendar, shift assignment to employees/departments (`mode: "ASSIGN"`), leave balance adjustment, and leave calendar view.
4. **Recruitment & Payroll Depth**: Create vacancy requisition, interview scheduling, candidate-to-employee conversion, salary structure assignment, payroll advances/loans.
5. **Organization Chart & HR Settings**: Visual reporting tree (`/api/v1/school/hr/organization-chart`) and employee numbering config view.
6. **Live Isolated QA & Device Verification**: Run live API E2E checks against `arclivo_qa` once Docker Desktop is running, capture screenshots across light/dark/Hindi/320–430px viewports, and test Android APK + iPhone Safari PWA on physical devices.
