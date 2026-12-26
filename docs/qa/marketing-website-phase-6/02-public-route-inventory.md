# 02. Complete Public Marketing Route Inventory & Status

- **Total Unique Public URLs Audited Live in Chromium**: 243 (233 from `/sitemap.xml` + 10 index/alias/confirmation routes)
- **404 Recovery Route Tested**: `/blog/definitely-does-not-exist-phase6` -> HTTP `404` (`noindex`, single `<h1>`, Header/Main/Footer intact)
- **Note on Lazy Image Decoding**: On `/`, `school-consultation.webp` was verified loading (`complete: true`, `naturalWidth: 620`) in `task-1332`; during the 110ms bulk crawl its deferred fetch finished right after snapshot.
- **Note on Studio/Template Dual H1s**: `/studio`, `/studio/website`, and 13 `/templates/*` routes report `h1Count: 2` because shared `@arclivo/website-builder` `<WebsiteRenderer>` renders a simulated school homepage `<h1>` inside the preview pane (protected external package outside Phase 6 modification scope).

| Route | Status | Page Title | Canonical | H1 | Meta Chars | Console/Page Errors | Verification |
|---|---:|---|---|---:|---:|---:|---|
| `/` | 200 | Arclivo School Cloud — The Connected Campus Platform | Yes | 1 | 198 | 0 | **PASS** |
| `/product` | 200 | Arclivo Platform Overview — The Architectural Directory | Yes | 1 | 121 | 0 | **PASS** |
| `/features` | 200 | All Platform Features — Arclivo Digital Product Catalogue | Yes | 1 | 122 | 0 | **PASS** |
| `/products/school-erp` | 200 | School ERP Command Center — Arclivo School Cloud | Yes | 1 | 115 | 0 | **PASS** |
| `/products/student-management` | 200 | Student Information System — Arclivo School Cloud | Yes | 1 | 143 | 0 | **PASS** |
| `/products/admissions` | 200 | Admission Management — Arclivo School Cloud | Yes | 1 | 138 | 0 | **PASS** |
| `/products/attendance` | 200 | Student & Staff Attendance Software — Arclivo | Yes | 1 | 106 | 0 | **PASS** |
| `/products/timetable` | 200 | Timetable Management — Arclivo School Cloud | Yes | 1 | 131 | 0 | **PASS** |
| `/products/homework` | 200 | Homework & Assignments — Arclivo School Cloud | Yes | 1 | 140 | 0 | **PASS** |
| `/products/examinations` | 200 | School Examinations & Report Card Engine — Arclivo | Yes | 1 | 111 | 0 | **PASS** |
| `/products/fees-finance` | 200 | Fees & Finance Management — Arclivo School Cloud | Yes | 1 | 143 | 0 | **PASS** |
| `/products/finance` | 200 | School Fees & Double-Entry Accounting — Arclivo | Yes | 1 | 125 | 0 | **PASS** |
| `/products/hr-payroll` | 200 | School HR & Payroll Management — Arclivo | Yes | 1 | 121 | 0 | **PASS** |
| `/products/library` | 200 | Library Management — Arclivo School Cloud | Yes | 1 | 138 | 0 | **PASS** |
| `/products/transport` | 200 | Transport Management — Arclivo School Cloud | Yes | 1 | 148 | 0 | **PASS** |
| `/products/hostel` | 200 | Hostel Management — Arclivo School Cloud | Yes | 1 | 149 | 0 | **PASS** |
| `/products/inventory` | 200 | Inventory & Asset Management — Arclivo School Cloud | Yes | 1 | 136 | 0 | **PASS** |
| `/products/communication` | 200 | School Communication — Arclivo School Cloud | Yes | 1 | 136 | 0 | **PASS** |
| `/products/documents` | 200 | ID Cards & Certificates — Arclivo School Cloud | Yes | 1 | 138 | 0 | **PASS** |
| `/products/school-website` | 200 | School Website Builder — Arclivo School Cloud | Yes | 1 | 138 | 0 | **PASS** |
| `/products/website-builder` | 200 | School Website Design Studio — Arclivo School Cloud | Yes | 1 | 126 | 0 | **PASS** |
| `/products/mobile-app` | 200 | School Mobile Application — Arclivo School Cloud | Yes | 1 | 128 | 0 | **PASS** |
| `/products/mobile-apps` | 200 | School-Branded Mobile Apps (Android APK & iPhone PWA) — Arclivo | Yes | 1 | 129 | 0 | **PASS** |
| `/products/multi-branch` | 200 | Multi-Branch School Management — Arclivo School Cloud | Yes | 1 | 146 | 0 | **PASS** |
| `/products/lms` | 200 | School Learning Management & Homework — Arclivo | Yes | 1 | 128 | 0 | **PASS** |
| `/products/automation` | 200 | School Workflow Automation — Arclivo | Yes | 1 | 115 | 0 | **PASS** |
| `/products/analytics` | 200 | School Analytics & Institutional Reporting — Arclivo | Yes | 1 | 117 | 0 | **PASS** |
| `/solutions/school-owners` | 200 | Solutions for School Owners & Trustees \| Arclivo School Cloud | Yes | 1 | 139 | 0 | **PASS** |
| `/solutions/principals` | 200 | Solutions for School Principals \| Arclivo School Cloud | Yes | 1 | 141 | 0 | **PASS** |
| `/solutions/administrators` | 200 | Solutions for School Administrators \| Arclivo School Cloud | Yes | 1 | 122 | 0 | **PASS** |
| `/solutions/teachers` | 200 | Solutions for Teachers \| Arclivo School Cloud | Yes | 1 | 121 | 0 | **PASS** |
| `/solutions/parents` | 200 | Solutions for Parents \| Arclivo School Cloud | Yes | 1 | 130 | 0 | **PASS** |
| `/solutions/students` | 200 | Solutions for Students \| Arclivo School Cloud | Yes | 1 | 119 | 0 | **PASS** |
| `/solutions/accountants` | 200 | Solutions for School Accountants \| Arclivo School Cloud | Yes | 1 | 140 | 0 | **PASS** |
| `/solutions/multi-branch-schools` | 200 | Solutions for Multi-Branch Schools \| Arclivo School Cloud | Yes | 1 | 138 | 0 | **PASS** |
| `/solutions/residential-schools` | 200 | Solutions for Residential & Boarding Schools \| Arclivo School Cloud | Yes | 1 | 127 | 0 | **PASS** |
| `/solutions/school-operations` | 200 | Solutions for School Operations Teams \| Arclivo School Cloud | Yes | 1 | 139 | 0 | **PASS** |
| `/solutions/schools` | 200 | Solutions for Schools — Arclivo School Cloud | Yes | 1 | 124 | 0 | **PASS** |
| `/solutions/school-groups` | 200 | Solutions for School Groups & Multi-Campus Trusts — Arclivo | Yes | 1 | 125 | 0 | **PASS** |
| `/studio` | 200 | Arclivo School Studio — Imagine Your School, Digitally Connected | Yes | 2 | 160 | 0 | **PASS (Preview H1 Note)** |
| `/studio/website` | 200 | School Website Studio — Responsive Template & Brand Preview | Yes | 2 | 134 | 0 | **PASS (Preview H1 Note)** |
| `/studio/mobile-app` | 200 | School Mobile App Studio — Android APK & iPhone PWA Concept Preview | Yes | 1 | 159 | 0 | **PASS** |
| `/demo` | 200 | Interactive Product Demo — Arclivo School Cloud | Yes | 1 | 145 | 0 | **PASS** |
| `/demo/school` | 200 | Arclivo Demo Academy — Isolated Role-Based ERP Demo | Yes | 1 | 161 | 0 | **PASS** |
| `/tour` | 200 | Guided Product Tour — A Walk Through Your Digital Campus \| Arclivo | Yes | 1 | 140 | 0 | **PASS** |
| `/tools` | 200 | Free School Management Tools & Calculators — Arclivo | Yes | 1 | 156 | 0 | **PASS** |
| `/tools/readiness` | 200 | School Digital Readiness Assessment — Free 0–100 Audit \| Arclivo | Yes | 1 | 145 | 0 | **PASS** |
| `/tools/software-cost` | 200 | School Software Cost Estimator — Approved Plan Evaluator \| Arclivo | Yes | 1 | 126 | 0 | **PASS** |
| `/tools/fee-calculator` | 200 | School Fee Collection Calculator — Minor-Unit Projection \| Arclivo | Yes | 1 | 128 | 0 | **PASS** |
| `/tools/erp-selector` | 200 | School ERP Selection Guide — Deterministic Module Blueprint \| Arclivo | Yes | 1 | 130 | 0 | **PASS** |
| `/tools/website-audit` | 200 | School Website Hygiene Audit — Safe Metadata & Accessibility Check | Yes | 1 | 134 | 0 | **PASS** |
| `/compare` | 200 | Compare Campus Approaches & Architecture Plans — Arclivo | Yes | 1 | 135 | 0 | **PASS** |
| `/pricing` | 200 | Pricing & Institutional Configurator — Arclivo School Cloud | Yes | 1 | 134 | 0 | **PASS** |
| `/pricing-calculator` | 200 | School Requirements & Pricing Calculator \| Arclivo School Cloud | Yes | 1 | 151 | 0 | **PASS** |
| `/templates` | 200 | School Website Templates Gallery — Arclivo School Cloud | Yes | 1 | 126 | 0 | **PASS** |
| `/book-demo` | 200 | Book a Consultation — Arclivo School Cloud | Yes | 1 | 138 | 0 | **PASS** |
| `/request-quote` | 200 | Request a School Quotation \| Arclivo School Cloud | Yes | 1 | 125 | 0 | **PASS** |
| `/request-callback` | 200 | Request a Callback \| Arclivo School Cloud | Yes | 1 | 132 | 0 | **PASS** |
| `/partners` | 200 | School Partner Program \| Arclivo School Cloud | Yes | 1 | 152 | 0 | **PASS** |
| `/about` | 200 | About Arclivo School Cloud — Mission & Architecture | Yes | 1 | 168 | 0 | **PASS** |
| `/company/vision` | 200 | Vision & Manifesto — The Future of Connected Education \| Arclivo | Yes | 1 | 135 | 0 | **PASS** |
| `/careers` | 200 | Careers at ArclivoLabs \| Arclivo School Cloud | Yes | 1 | 122 | 0 | **PASS** |
| `/technology` | 200 | Platform Technology — The Engineering Behind The Connected Campus | Yes | 1 | 150 | 0 | **PASS** |
| `/brand` | 200 | Brand & Media Center — Approved Marks & Tokens \| Arclivo | Yes | 1 | 118 | 0 | **PASS** |
| `/changelog` | 200 | Changelog — The Evolution Journal \| Arclivo School Cloud | Yes | 1 | 146 | 0 | **PASS** |
| `/updates` | 200 | Product Updates & Release Notes \| Arclivo School Cloud | Yes | 1 | 83 | 0 | **PASS** |
| `/roadmap` | 200 | Product Roadmap — The Next Chapter \| Arclivo School Cloud | Yes | 1 | 150 | 0 | **PASS** |
| `/implementation` | 200 | School Implementation Guide — 10 Stages to a Connected Campus | Yes | 1 | 164 | 0 | **PASS** |
| `/docs` | 200 | Product Documentation Archive — The Connected Campus \| Arclivo | Yes | 1 | 150 | 0 | **PASS** |
| `/getting-started` | 200 | Getting Started by Campus Role — Arclivo Documentation | Yes | 1 | 158 | 0 | **PASS** |
| `/academy` | 200 | Arclivo Video Academy — Learn Your Way Around The Campus | Yes | 1 | 105 | 0 | **PASS** |
| `/tutorials` | 200 | Product Tutorials & Learning Center \| Arclivo School Cloud | Yes | 1 | 127 | 0 | **PASS** |
| `/customers` | 200 | Customer Stories — Verified School Experiences \| Arclivo | Yes | 1 | 129 | 0 | **PASS** |
| `/status` | 200 | Platform Status — Service Health & Incidents \| Arclivo School Cloud | Yes | 1 | 150 | 0 | **PASS** |
| `/status/incidents` | 200 | Published Incident History — Platform Status \| Arclivo | Yes | 1 | 81 | 0 | **PASS** |
| `/contact` | 200 | Contact — Arclivo School Cloud | Yes | 1 | 120 | 0 | **PASS** |
| `/customer-support` | 200 | Customer Support Center \| Arclivo School Cloud | Yes | 1 | 122 | 0 | **PASS** |
| `/security` | 200 | Security & Trust Center — Arclivo School Cloud | Yes | 1 | 147 | 0 | **PASS** |
| `/trust-center` | 200 | Security & Trust Center \| Arclivo School Cloud | Yes | 1 | 145 | 0 | **PASS** |
| `/help` | 200 | Help Center — Arclivo School Cloud Documentation | Yes | 1 | 150 | 0 | **PASS** |
| `/resources` | 200 | Resources & Institutional Journal — Arclivo School Cloud | Yes | 1 | 126 | 0 | **PASS** |
| `/blog` | 200 | Blog & Practical School Guides \| Arclivo School Cloud | Yes | 1 | 166 | 0 | **PASS** |
| `/faq` | 200 | Frequently Asked Questions — Arclivo School Cloud | Yes | 1 | 156 | 0 | **PASS** |
| `/privacy` | 200 | Privacy & Child Safeguarding Policy — Arclivo School Cloud | Yes | 1 | 144 | 0 | **PASS** |
| `/terms` | 200 | Platform Terms of Service — Arclivo School Cloud | Yes | 1 | 109 | 0 | **PASS** |
| `/data-protection` | 200 | Data Protection Architecture — Arclivo School Cloud | Yes | 1 | 123 | 0 | **PASS** |
| `/refund-policy` | 200 | Subscription Refund Policy — Arclivo School Cloud | Yes | 1 | 116 | 0 | **PASS** |
| `/cancellation-policy` | 200 | Subscription Cancellation Policy — Arclivo School Cloud | Yes | 1 | 117 | 0 | **PASS** |
| `/cookie-policy` | 200 | Cookie & Local Storage Policy — Arclivo School Cloud | Yes | 1 | 113 | 0 | **PASS** |
| `/acceptable-use` | 200 | Acceptable Use Policy — Arclivo School Cloud | Yes | 1 | 108 | 0 | **PASS** |
| `/resources/practical-guide-to-digital-school-management` | 200 | A Practical Guide to Digital School Management — Arclivo Resources | Yes | 1 | 151 | 0 | **PASS** |
| `/resources/how-to-evaluate-school-erp-software` | 200 | How to Evaluate School ERP Software Without Marketing Hype — Arclivo Resources | Yes | 1 | 135 | 0 | **PASS** |
| `/resources/building-a-professional-school-website` | 200 | Building a Professional School Website Parents Actually Trust — Arclivo Resources | Yes | 1 | 132 | 0 | **PASS** |
| `/resources/android-apk-and-iphone-pwa-explained` | 200 | Android APK and iPhone Safari PWA Distribution Explained — Arclivo Resources | Yes | 1 | 154 | 0 | **PASS** |
| `/resources/improving-student-attendance-administration` | 200 | Improving Student Attendance Administration With Explicit States — Arclivo Resources | Yes | 1 | 111 | 0 | **PASS** |
| `/resources/managing-school-fee-records` | 200 | Managing School Fee Records & Double-Entry Reconciliation — Arclivo Resources | Yes | 1 | 139 | 0 | **PASS** |
| `/help/school-login-and-workspace-switching` | 200 | Signing In to Your School Portal & Switching Workspaces — Arclivo Help Center | Yes | 1 | 107 | 0 | **PASS** |
| `/help/account-invitation-and-password-recovery` | 200 | Accepting School Invitations & Recovering Account Access — Arclivo Help Center | Yes | 1 | 102 | 0 | **PASS** |
| `/help/student-admission-and-conversion` | 200 | Reviewing Student Admissions & Converting Applications — Arclivo Help Center | Yes | 1 | 98 | 0 | **PASS** |
| `/help/class-section-and-subject-setup` | 200 | Configuring Classes, Sections & Subject Curricula — Arclivo Help Center | Yes | 1 | 80 | 0 | **PASS** |
| `/help/teacher-subject-assignment-and-timetables` | 200 | Assigning Teachers to Sections & Checking Timetable Clashes — Arclivo Help Center | Yes | 1 | 90 | 0 | **PASS** |
| `/help/recording-daily-and-period-attendance` | 200 | Recording Daily Student & Period Attendance Registers — Arclivo Help Center | Yes | 1 | 100 | 0 | **PASS** |
| `/help/submitting-attendance-correction-requests` | 200 | Audited Attendance Corrections & Reopening Registers — Arclivo Help Center | Yes | 1 | 83 | 0 | **PASS** |
| `/help/generating-fee-invoices-and-structures` | 200 | Building Fee Structures & Generating Student Term Invoices — Arclivo Help Center | Yes | 1 | 85 | 0 | **PASS** |
| `/help/accessing-verified-fee-receipts` | 200 | Downloading Verified Tuition Receipts (Parents & Accounts) — Arclivo Help Center | Yes | 1 | 83 | 0 | **PASS** |
| `/help/creating-lms-lessons-and-homework` | 200 | Publishing Digital Classroom Lessons & Homework Assignments — Arclivo Help Center | Yes | 1 | 81 | 0 | **PASS** |
| `/help/grading-student-submissions-with-rubrics` | 200 | Reviewing Homework Submissions & Grading Rubrics — Arclivo Help Center | Yes | 1 | 82 | 0 | **PASS** |
| `/help/running-server-timed-online-quizzes` | 200 | Administering Server-Timed Quizzes Safely — Arclivo Help Center | Yes | 1 | 80 | 0 | **PASS** |
| `/help/parent-portal-linked-child-monitoring` | 200 | Using the Parent Portal & Switching Verified Children — Arclivo Help Center | Yes | 1 | 84 | 0 | **PASS** |
| `/help/editing-your-school-website-safely` | 200 | Editing School Website Pages in Isolated Draft Mode — Arclivo Help Center | Yes | 1 | 94 | 0 | **PASS** |
| `/help/previewing-and-publishing-website-releases` | 200 | Previewing Drafts, Approval Sign-Off & Rolling Back Releases — Arclivo Help Center | Yes | 1 | 88 | 0 | **PASS** |
| `/help/connecting-verified-custom-school-domains` | 200 | Connecting & Verifying a Custom School Domain — Arclivo Help Center | Yes | 1 | 80 | 0 | **PASS** |
| `/help/installing-branded-android-school-app` | 200 | Direct Android APK Installation From Your School Website — Arclivo Help Center | Yes | 1 | 92 | 0 | **PASS** |
| `/help/installing-iphone-safari-school-pwa` | 200 | Adding Your School Web App (PWA) on iPhone via Safari — Arclivo Help Center | Yes | 1 | 95 | 0 | **PASS** |
| `/help/updating-school-mobile-apps-and-pwas` | 200 | How School Mobile App & PWA Updates Work — Arclivo Help Center | Yes | 1 | 88 | 0 | **PASS** |
| `/help/managing-school-roles-and-permissions` | 200 | Reviewing Built-In Roles, Custom Overrides & Access Boundaries — Arclivo Help Center | Yes | 1 | 79 | 0 | **PASS** |
| `/help/configuring-school-branches-and-sessions` | 200 | Operating Multi-Branch Campuses & Academic Sessions — Arclivo Help Center | Yes | 1 | 77 | 0 | **PASS** |
| `/help/exam-scheduling-moderation-and-report-cards` | 200 | Scheduling Examinations, Locking Marks & Publishing Report Cards — Arclivo Help Center | Yes | 1 | 87 | 0 | **PASS** |
| `/help/employee-leave-and-payroll-preparation` | 200 | Handling Staff Leave Requests & Payroll Preparation Runs — Arclivo Help Center | Yes | 1 | 87 | 0 | **PASS** |
| `/help/library-catalog-circulation-and-barcodes` | 200 | Managing Library Book Copies, Loans & Reservations — Arclivo Help Center | Yes | 1 | 86 | 0 | **PASS** |
| `/help/transport-routes-hostel-and-pickup-security` | 200 | Transport Allocations, Hostel Beds & Guardian Pickup Verification — Arclivo Help Center | Yes | 1 | 76 | 0 | **PASS** |
| `/help/configuring-school-automation-workflows` | 200 | Setting Up Guarded Campus Automation Rules — Arclivo Help Center | Yes | 1 | 81 | 0 | **PASS** |
| `/help/exporting-analytics-reports-safely` | 200 | Viewing Scoped Analytics & Exporting Safe Reports — Arclivo Help Center | Yes | 1 | 73 | 0 | **PASS** |
| `/help/managing-sessions-and-two-factor-authentication` | 200 | Managing Active Device Sessions & Two-Factor Security — Arclivo Help Center | Yes | 1 | 85 | 0 | **PASS** |
| `/help/viewing-school-subscription-and-usage-limits` | 200 | Inspecting Subscription Entitlements, Invoices & Quotas — Arclivo Help Center | Yes | 1 | 90 | 0 | **PASS** |
| `/help/contacting-institutional-support-safely` | 200 | Submitting Support Requests From Inside Your School Portal — Arclivo Help Center | Yes | 1 | 101 | 0 | **PASS** |
| `/help/how-to-select-your-school-during-login` | 200 | Selecting Your Campus Code During Portal Sign-In — Arclivo Help Center | Yes | 1 | 92 | 0 | **PASS** |
| `/help/checking-homework-assignments-and-feedback` | 200 | Checking Assigned Homework & Submitting Files Before Deadlines — Arclivo Help Center | Yes | 1 | 86 | 0 | **PASS** |
| `/help/parent-attendance-notices-and-fee-receipts` | 200 | Viewing Child Attendance, Notices & Fee Receipts in Parent Portal — Arclivo Help Center | Yes | 1 | 92 | 0 | **PASS** |
| `/help/reviewing-library-catalog-and-returns` | 200 | Managing Book Barcodes, Loans & Overdue Returns — Arclivo Help Center | Yes | 1 | 79 | 0 | **PASS** |
| `/help/transport-routes-stops-and-driver-lists` | 200 | Configuring School Bus Routes, Pickup Stops & Driver Rosters — Arclivo Help Center | Yes | 1 | 72 | 0 | **PASS** |
| `/help/managing-notices-and-communication-channels` | 200 | Publishing School Notices & Understanding Messaging Channels — Arclivo Help Center | Yes | 1 | 104 | 0 | **PASS** |
| `/help/printing-id-cards-and-transfer-certificates` | 200 | Generating Student ID Cards, Transfer Certificates & Bonafides — Arclivo Help Center | Yes | 1 | 88 | 0 | **PASS** |
| `/help/checking-published-examination-report-cards` | 200 | Checking Examination Schedules & Published Report Cards — Arclivo Help Center | Yes | 1 | 86 | 0 | **PASS** |
| `/docs/getting-started/platform-overview` | 200 | Platform Overview — Arclivo Documentation | Yes | 1 | 132 | 0 | **PASS** |
| `/docs/getting-started/school-workspace` | 200 | School Workspace Model — Arclivo Documentation | Yes | 1 | 99 | 0 | **PASS** |
| `/docs/getting-started/account-access` | 200 | Account Access & Invitations — Arclivo Documentation | Yes | 1 | 110 | 0 | **PASS** |
| `/docs/getting-started/initial-configuration` | 200 | Initial Configuration Sequence — Arclivo Documentation | Yes | 1 | 97 | 0 | **PASS** |
| `/docs/administration/school-settings` | 200 | School Settings Governance — Arclivo Documentation | Yes | 1 | 100 | 0 | **PASS** |
| `/docs/administration/academic-sessions` | 200 | Academic Sessions — Arclivo Documentation | Yes | 1 | 89 | 0 | **PASS** |
| `/docs/administration/classes-and-sections` | 200 | Classes and Sections — Arclivo Documentation | Yes | 1 | 105 | 0 | **PASS** |
| `/docs/administration/student-management` | 200 | Student & Guardian Management — Arclivo Documentation | Yes | 1 | 103 | 0 | **PASS** |
| `/docs/administration/employee-management` | 200 | Employee & Faculty Management — Arclivo Documentation | Yes | 1 | 111 | 0 | **PASS** |
| `/docs/academics/subjects` | 200 | Subjects & Curricula — Arclivo Documentation | Yes | 1 | 96 | 0 | **PASS** |
| `/docs/academics/timetable` | 200 | Timetable & Clash Detection — Arclivo Documentation | Yes | 1 | 106 | 0 | **PASS** |
| `/docs/academics/attendance` | 200 | Attendance State Semantics — Arclivo Documentation | Yes | 1 | 107 | 0 | **PASS** |
| `/docs/academics/examinations` | 200 | Examinations & Marks Moderation — Arclivo Documentation | Yes | 1 | 122 | 0 | **PASS** |
| `/docs/academics/learning-management` | 200 | Learning Management (LMS) — Arclivo Documentation | Yes | 1 | 113 | 0 | **PASS** |
| `/docs/finance/fee-configuration` | 200 | Fee Configuration & Concessions — Arclivo Documentation | Yes | 1 | 98 | 0 | **PASS** |
| `/docs/finance/student-invoices` | 200 | Student Invoices — Arclivo Documentation | Yes | 1 | 96 | 0 | **PASS** |
| `/docs/finance/payment-records` | 200 | Payment Records & Reconciliation — Arclivo Documentation | Yes | 1 | 99 | 0 | **PASS** |
| `/docs/finance/receipts` | 200 | Official Receipts — Arclivo Documentation | Yes | 1 | 106 | 0 | **PASS** |
| `/docs/finance/financial-reports` | 200 | Financial Reports & Safe Exports — Arclivo Documentation | Yes | 1 | 95 | 0 | **PASS** |
| `/docs/website-builder/templates` | 200 | School Website Templates — Arclivo Documentation | Yes | 1 | 135 | 0 | **PASS** |
| `/docs/website-builder/branding` | 200 | Website Branding & Contrast — Arclivo Documentation | Yes | 1 | 116 | 0 | **PASS** |
| `/docs/website-builder/page-management` | 200 | Page Management & Sections — Arclivo Documentation | Yes | 1 | 111 | 0 | **PASS** |
| `/docs/website-builder/preview` | 200 | Isolated Preview Workspace — Arclivo Documentation | Yes | 1 | 105 | 0 | **PASS** |
| `/docs/website-builder/publishing` | 200 | Principal Approval & Publishing — Arclivo Documentation | Yes | 1 | 104 | 0 | **PASS** |
| `/docs/website-builder/custom-domains` | 200 | Custom Domains & TLS Verification — Arclivo Documentation | Yes | 1 | 103 | 0 | **PASS** |
| `/docs/mobile-experiences/android-apk-overview` | 200 | Android APK Overview — Arclivo Documentation | Yes | 1 | 112 | 0 | **PASS** |
| `/docs/mobile-experiences/android-installation` | 200 | Android Installation Architecture — Arclivo Documentation | Yes | 1 | 108 | 0 | **PASS** |
| `/docs/mobile-experiences/android-updates` | 200 | Android App Update Policy — Arclivo Documentation | Yes | 1 | 101 | 0 | **PASS** |
| `/docs/mobile-experiences/iphone-pwa-overview` | 200 | iPhone Safari PWA Overview — Arclivo Documentation | Yes | 1 | 107 | 0 | **PASS** |
| `/docs/mobile-experiences/safari-installation` | 200 | Safari Home Screen Installation — Arclivo Documentation | Yes | 1 | 95 | 0 | **PASS** |
| `/docs/mobile-experiences/mobile-troubleshooting` | 200 | Mobile Readiness Troubleshooting — Arclivo Documentation | Yes | 1 | 111 | 0 | **PASS** |
| `/docs/security-and-access/user-roles` | 200 | Built-In & Custom User Roles — Arclivo Documentation | Yes | 1 | 123 | 0 | **PASS** |
| `/docs/security-and-access/permissions` | 200 | Server-Side Permission Enforcement — Arclivo Documentation | Yes | 1 | 122 | 0 | **PASS** |
| `/docs/security-and-access/account-security` | 200 | Credential Recovery & Sessions — Arclivo Documentation | Yes | 1 | 114 | 0 | **PASS** |
| `/docs/security-and-access/school-specific-data-access` | 200 | School-Specific Data Access (PostgreSQL RLS) — Arclivo Documentation | Yes | 1 | 92 | 0 | **PASS** |
| `/changelog/personalized-school-studio-demo-and-free-tools` | 200 | v0.1.0-studio.2: Personalized School Studio, Isolated Demo Academy & Free School Tools — Arclivo Changelog | Yes | 1 | 208 | 0 | **PASS** |
| `/changelog/white-label-mobile-branding-and-pwa-preview` | 200 | v0.1.0-mobile.1: School-Branded Android APK & Safari iPhone PWA Configuration Engine — Arclivo Changelog | Yes | 1 | 226 | 0 | **PASS** |
| `/changelog/website-builder-20-templates-and-draft-governance` | 200 | v0.1.0-website.1: Website Studio with 20 Verified School Templates & Approval Workflows — Arclivo Changelog | Yes | 1 | 158 | 0 | **PASS** |
| `/changelog/centralized-school-erp-core-and-48-rls-migrations` | 200 | v0.1.0-erp.1: Connected Campus Core ERP Foundation & 48 PostgreSQL RLS Migrations — Arclivo Changelog | Yes | 1 | 192 | 0 | **PASS** |
| `/academy/introduction-to-arclivo-school-cloud` | 200 | Introduction to Arclivo School Cloud — Arclivo Academy | Yes | 1 | 110 | 0 | **PASS** |
| `/tutorials/introduction-to-arclivo-school-cloud` | 200 | Introduction to Arclivo School Cloud — Arclivo Tutorials | Yes | 1 | 110 | 0 | **PASS** |
| `/academy/school-administration-dashboard` | 200 | School Administration Dashboard — Arclivo Academy | Yes | 1 | 112 | 0 | **PASS** |
| `/tutorials/school-administration-dashboard` | 200 | School Administration Dashboard — Arclivo Tutorials | Yes | 1 | 112 | 0 | **PASS** |
| `/academy/adding-a-student` | 200 | Student Onboarding & Guardian Linking — Arclivo Academy | Yes | 1 | 101 | 0 | **PASS** |
| `/tutorials/adding-a-student` | 200 | Student Onboarding & Guardian Linking — Arclivo Tutorials | Yes | 1 | 101 | 0 | **PASS** |
| `/academy/managing-classes-and-sections` | 200 | Managing Classes and Sections — Arclivo Academy | Yes | 1 | 106 | 0 | **PASS** |
| `/tutorials/managing-classes-and-sections` | 200 | Managing Classes and Sections — Arclivo Tutorials | Yes | 1 | 106 | 0 | **PASS** |
| `/academy/teacher-dashboard-overview` | 200 | Teacher Dashboard Overview — Arclivo Academy | Yes | 1 | 90 | 0 | **PASS** |
| `/tutorials/teacher-dashboard-overview` | 200 | Teacher Dashboard Overview — Arclivo Tutorials | Yes | 1 | 90 | 0 | **PASS** |
| `/academy/recording-attendance` | 200 | Recording Daily & Period Attendance — Arclivo Academy | Yes | 1 | 84 | 0 | **PASS** |
| `/tutorials/recording-attendance` | 200 | Recording Daily & Period Attendance — Arclivo Tutorials | Yes | 1 | 84 | 0 | **PASS** |
| `/academy/creating-homework` | 200 | Creating Homework & Coursework Rubrics — Arclivo Academy | Yes | 1 | 99 | 0 | **PASS** |
| `/tutorials/creating-homework` | 200 | Creating Homework & Coursework Rubrics — Arclivo Tutorials | Yes | 1 | 99 | 0 | **PASS** |
| `/academy/fee-management-overview` | 200 | Fee Management & Double-Entry Overview — Arclivo Academy | Yes | 1 | 109 | 0 | **PASS** |
| `/tutorials/fee-management-overview` | 200 | Fee Management & Double-Entry Overview — Arclivo Tutorials | Yes | 1 | 109 | 0 | **PASS** |
| `/academy/school-website-template-selection` | 200 | Selecting Your School Website Template — Arclivo Academy | Yes | 1 | 120 | 0 | **PASS** |
| `/tutorials/school-website-template-selection` | 200 | Selecting Your School Website Template — Arclivo Tutorials | Yes | 1 | 120 | 0 | **PASS** |
| `/academy/website-customization` | 200 | Customizing Branding & Pages Safely — Arclivo Academy | Yes | 1 | 105 | 0 | **PASS** |
| `/tutorials/website-customization` | 200 | Customizing Branding & Pages Safely — Arclivo Tutorials | Yes | 1 | 105 | 0 | **PASS** |
| `/academy/parent-portal-overview` | 200 | Parent Portal & Child Switcher Overview — Arclivo Academy | Yes | 1 | 110 | 0 | **PASS** |
| `/tutorials/parent-portal-overview` | 200 | Parent Portal & Child Switcher Overview — Arclivo Tutorials | Yes | 1 | 110 | 0 | **PASS** |
| `/academy/school-studio-walkthrough` | 200 | Complete School Studio Walkthrough — Arclivo Academy | Yes | 1 | 109 | 0 | **PASS** |
| `/tutorials/school-studio-walkthrough` | 200 | Complete School Studio Walkthrough — Arclivo Tutorials | Yes | 1 | 109 | 0 | **PASS** |
| `/academy/android-apk-installation` | 200 | Android Package Configuration (Architecture Preview) — Arclivo Academy | Yes | 1 | 91 | 0 | **PASS** |
| `/tutorials/android-apk-installation` | 200 | Android Package Configuration (Architecture Preview) — Arclivo Tutorials | Yes | 1 | 91 | 0 | **PASS** |
| `/academy/iphone-pwa-installation` | 200 | iPhone Safari Web App (PWA) Installation — Arclivo Academy | Yes | 1 | 106 | 0 | **PASS** |
| `/tutorials/iphone-pwa-installation` | 200 | iPhone Safari Web App (PWA) Installation — Arclivo Tutorials | Yes | 1 | 106 | 0 | **PASS** |
| `/academy/understanding-roles-and-permissions` | 200 | Understanding Roles, RBAC & Tenant Security — Arclivo Academy | Yes | 1 | 120 | 0 | **PASS** |
| `/tutorials/understanding-roles-and-permissions` | 200 | Understanding Roles, RBAC & Tenant Security — Arclivo Tutorials | Yes | 1 | 120 | 0 | **PASS** |
| `/blog/how-to-choose-school-management-software` | 200 | How to Choose School Management Software \| Arclivo Blog | Yes | 1 | 150 | 0 | **PASS** |
| `/blog/practical-guide-to-digital-school-attendance` | 200 | A Practical Guide to Digital School Attendance \| Arclivo Blog | Yes | 1 | 148 | 0 | **PASS** |
| `/blog/managing-school-fees-and-outstanding-payments` | 200 | Managing School Fees and Outstanding Payments \| Arclivo Blog | Yes | 1 | 147 | 0 | **PASS** |
| `/blog/preparing-a-school-for-erp-implementation` | 200 | Preparing a School for ERP Implementation \| Arclivo Blog | Yes | 1 | 153 | 0 | **PASS** |
| `/blog/improving-communication-between-schools-and-parents` | 200 | Improving Communication Between Schools and Parents \| Arclivo Blog | Yes | 1 | 126 | 0 | **PASS** |
| `/blog/organising-student-records-digitally` | 200 | Organising Student Records Digitally \| Arclivo Blog | Yes | 1 | 139 | 0 | **PASS** |
| `/blog/preparing-examination-results-and-report-cards` | 200 | Preparing Examination Results and Report Cards \| Arclivo Blog | Yes | 1 | 116 | 0 | **PASS** |
| `/blog/managing-multiple-school-branches` | 200 | Managing Multiple School Branches \| Arclivo Blog | Yes | 1 | 138 | 0 | **PASS** |
| `/blog/what-teachers-need-from-a-school-management-app` | 200 | What Teachers Need from a School Management App \| Arclivo Blog | Yes | 1 | 142 | 0 | **PASS** |
| `/blog/moving-school-administration-away-from-spreadsheets` | 200 | Moving School Administration Away from Spreadsheets \| Arclivo Blog | Yes | 1 | 136 | 0 | **PASS** |
| `/templates/modern-premium` | 200 | Modern Premium Template Studio — Arclivo School Cloud | Yes | 2 | 79 | 0 | **PASS (Preview H1 Note)** |
| `/templates/creative-kindergarten` | 200 | Creative Kindergarten Template Studio — Arclivo School Cloud | Yes | 2 | 95 | 0 | **PASS (Preview H1 Note)** |
| `/templates/classic-academic` | 200 | Classic Academic Template Studio — Arclivo School Cloud | Yes | 1 | 84 | 0 | **PASS** |
| `/templates/modern-minimal` | 200 | Modern Minimal Template Studio — Arclivo School Cloud | Yes | 1 | 77 | 0 | **PASS** |
| `/templates/luxury-private` | 200 | Luxury Private School Template Studio — Arclivo School Cloud | Yes | 2 | 91 | 0 | **PASS (Preview H1 Note)** |
| `/templates/modern-global-academy` | 200 | Modern Global Academy Template Studio — Arclivo School Cloud | Yes | 2 | 79 | 0 | **PASS (Preview H1 Note)** |
| `/templates/premium-institution` | 200 | Premium Educational Institution Template Studio — Arclivo School Cloud | Yes | 2 | 85 | 0 | **PASS (Preview H1 Note)** |
| `/templates/cbse-academic` | 200 | CBSE Academic Template Studio — Arclivo School Cloud | Yes | 2 | 137 | 0 | **PASS (Preview H1 Note)** |
| `/templates/icse-academic` | 200 | ICSE Academic Template Studio — Arclivo School Cloud | Yes | 1 | 123 | 0 | **PASS** |
| `/templates/heritage-school` | 200 | Heritage School Template Studio — Arclivo School Cloud | Yes | 2 | 108 | 0 | **PASS (Preview H1 Note)** |
| `/templates/playful-preschool` | 200 | Playful Preschool Template Studio — Arclivo School Cloud | Yes | 2 | 113 | 0 | **PASS (Preview H1 Note)** |
| `/templates/little-learners` | 200 | Little Learners Template Studio — Arclivo School Cloud | Yes | 2 | 96 | 0 | **PASS (Preview H1 Note)** |
| `/templates/montessori-inspired` | 200 | Montessori Inspired Template Studio — Arclivo School Cloud | Yes | 2 | 97 | 0 | **PASS (Preview H1 Note)** |
| `/templates/bold-contemporary` | 200 | Bold Contemporary Template Studio — Arclivo School Cloud | Yes | 1 | 107 | 0 | **PASS** |
| `/templates/science-technology` | 200 | Science & Technology Template Studio — Arclivo School Cloud | Yes | 2 | 109 | 0 | **PASS (Preview H1 Note)** |
| `/templates/future-learning` | 200 | Future Learning Academy Template Studio — Arclivo School Cloud | Yes | 1 | 110 | 0 | **PASS** |
| `/templates/residential-boarding` | 200 | Residential Boarding School Template Studio — Arclivo School Cloud | Yes | 2 | 120 | 0 | **PASS (Preview H1 Note)** |
| `/templates/sports-academy` | 200 | Sports Academy Template Studio — Arclivo School Cloud | Yes | 1 | 110 | 0 | **PASS** |
| `/templates/rural-community` | 200 | Rural & Community School Template Studio — Arclivo School Cloud | Yes | 2 | 139 | 0 | **PASS (Preview H1 Note)** |
| `/templates/multi-branch-group` | 200 | Multi-Branch Education Group Template Studio — Arclivo School Cloud | Yes | 1 | 120 | 0 | **PASS** |
| `/products` | 200 | Arclivo Platform Overview — The Architectural Directory | Yes | 1 | 121 | 0 | **PASS** |
| `/solutions` | 200 | Solutions for Schools — Arclivo School Cloud | Yes | 1 | 124 | 0 | **PASS** |
| `/privacy-policy` | 200 | Privacy & Child Safeguarding Policy — Arclivo School Cloud | Yes | 1 | 99 | 0 | **PASS** |
| `/terms-and-conditions` | 200 | Terms & Conditions — Arclivo School Cloud | Yes | 1 | 104 | 0 | **PASS** |
| `/data-privacy` | 200 | Data Privacy & Isolation — Arclivo School Cloud | Yes | 1 | 113 | 0 | **PASS** |
| `/thank-you/demo` | 200 | Demo Request Confirmation \| Arclivo School Cloud | No (`noindex`) | 1 | 72 | 0 | **PASS** |
| `/thank-you/contact` | 200 | Contact Confirmation \| Arclivo School Cloud | No (`noindex`) | 1 | 68 | 0 | **PASS** |
| `/thank-you/quote` | 200 | Quotation Enquiry Received \| Arclivo School Cloud | No (`noindex`) | 1 | 65 | 0 | **PASS** |
| `/thank-you/callback` | 200 | Callback Enquiry Received \| Arclivo School Cloud | No (`noindex`) | 1 | 64 | 0 | **PASS** |
| `/thank-you/partner` | 200 | Partner Information \| Arclivo School Cloud | No (`noindex`) | 1 | 67 | 0 | **PASS** |
