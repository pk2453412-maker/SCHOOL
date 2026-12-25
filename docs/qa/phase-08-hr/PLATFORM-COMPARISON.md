# Phase 08 — platform comparison

`Source present` means a route or shared implementation exists. It does not claim live backend or device parity.

| Module | Website | PWA | Android | Evidence / status |
| --- | --- | --- | --- | --- |
| HR dashboard and reports | Dedicated HR pages | Same Next.js pages | HR home and reports routes | Android UI component tests; runtime not exercised |
| Employee directory/create/detail | HR pages and employee APIs | Same web source | Directory, add employee, shared leadership employee detail | Source and mobile tests; DB create/update blocked |
| Departments/designations/org chart | Dedicated pages | Same web source | Dedicated routes | Mobile screen tests; persistence blocked |
| Recruitment and onboarding | Dedicated pages and APIs | Same web source | Leadership recruitment/onboarding routes | Domain transitions tested; authenticated journey blocked |
| Attendance and shifts | Shared school attendance APIs and web portal | Same web source | Attendance, shifts, approvals | Mobile synthetic tests; pagination/timezone regressions fixed and retested |
| Leave | Web HR/leave pages and shared APIs | Same web source | Leave and approvals routes | Domain/mobile checks; approval + balance DB flow blocked |
| Compensation and payroll | HR compensation plus payroll pages/APIs | Same web source | Leadership payroll route and employee self-service routes | Payroll domain and employee task checks; payroll DB cycle blocked |
| Payslips | Payroll and employee self-service | Same web source | Employee payslip API/screen paths | PDF domain generation tested; authenticated download parity blocked |
| ID cards/certificates | HR routes and employee APIs | Same web source | HR document issue and employee-facing document destinations | Synthetic PDF generator tests; on-device delivery blocked |
| Documents | Employee private-document APIs and HR screens | Same web source | HR documents and issue routes | Access behavior not exercised against DB/storage |
| Branch transfer | Authorized branch selector in web transfer dialog | Same web source | Authorized branch selector and required destination; shared schema rejects missing destination | UI/schema regressions pass; actual branch persistence blocked |
| PWA install/offline/push | N/A | Manifest and school service-worker routes exist | N/A | Browser lifecycle and push delivery not tested |
| Branch/tenant synchronization | Shared server services | Same web APIs | Same APIs | Requires isolated PostgreSQL and authorized test accounts; blocked |

No working web functionality was removed to make the platforms look equivalent. Android has a distinct, smaller route surface and several leadership-shared screens; exact action-by-action parity needs authenticated runtime review.
