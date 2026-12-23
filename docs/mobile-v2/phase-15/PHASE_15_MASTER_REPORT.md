# Phase 15 master report

**Production decision: NOT READY.** The isolated validation verified school creation, representative business workflows and the shared Android runtime bundle. The release still requires the outstanding checks in the [release checklist](RELEASE_CHECKLIST.md).

## Schools and scope

| School code | Fictional school | Brand | Onboarding evidence |
| --- | --- | --- | --- |
| GVPS001 | Green Valley Public School | Green | Created through the six-step platform wizard, persisted and reopened. |
| SIS002 | Sunrise International School | Blue | Created through the six-step platform wizard, persisted and reopened. |
| RAS003 | Royal Academy School | Purple | Created through the six-step platform wizard, persisted and reopened. |

Each wizard creation returned HTTP 201 and persisted two branches and one current academic session. The Super Admin used TOTP on the QA web login. Fixture seeding added a historical academic session and school-scoped personas for each school. It includes a parent with multiple linked children and a teacher with Teacher and Class Teacher assignments. The scripts used fixture activation and owner provisioning to exercise distribution. The end-to-end activation and owner invitation UI still need coverage. The workflows below use fictional records in the isolated PostgreSQL 18 cluster. External providers, real payments, production data changes, and publication are outside this execution.

The source audit found 32 registered roles, 38 module groups, 1,524 website and API routes, 382 Expo routes, 268 test files, and 1,549 feature records. See the [role and workflow matrix](ROLE_AND_WORKFLOW_MATRIX.md) and the [source feature inventory](../../../artifacts/qa/phase-15/inventory/FEATURE_REGISTRY.json). The inventory is a map of code and linked tests. A discovered route or matched source test carries no independent release pass.

## Application test evidence

| Area | Observed result | Remaining acceptance |
| --- | --- | --- |
| Shared application regression | Root Vitest reported 668 passed and 31 skipped. Expo Vitest reported 490 passed in 53 files. | Skipped tests retain their original status. |
| Browser and builds | Three Chromium smoke checks, 10 visual regression tests and 25 QA Control Center tests passed. The Next.js production build compiled and generated 392 static pages. The BullMQ worker production build passed. | Full role, keyboard, accessibility, form and control audit across authenticated routes. |
| Database and isolation | Applied 79 baseline migrations plus one CMS public-context migration. Restricted-role database suite reported 64 passed, 1 skipped and 0 failed. A separate database restore rehearsal and the focused distribution RLS test passed. | The distribution RLS test is skipped in the broad suite and must run through its separately guarded QA target. Production backup custody and restore operations still require staging evidence. |
| Authentication | All 25 personas at each named school completed mobile login, bootstrap, dashboard and logout. Each school owner was rejected when signing in under a different school code. The platform Super Admin verified TOTP. | Account recovery and switching, session expiry, invitation and revocation journeys, and full permission variants. |
| Academics and family | Teacher published homework, student submitted, teacher published feedback and the student read it. Teacher attendance reached the linked guardian. Parent results and report-card read paths responded. | Full syllabus, timetable, leave, examination registration, publication and correction journeys for each school. |
| Finance and payroll | Fictional cash fee posting and official PDF receipt passed. Finance assertions and payslip PDF generation ran. | Accountant reconciliation, refund/cancellation variants, payroll and gateway lifecycle acceptance. |
| Exam calculations | The examination calculation scenario tests and controller policy tests passed in Vitest. Mobile paper entry reads and writes the scoped LMS question API when its permission is present. | Controller-only question-bank authoring, live grade approval through publication and correction, and documentary reconciliation. |
| Inventory and assets | Goods receipt and persisted balance, retry idempotency, and lookup of a generated asset QR through the verifier passed. Stocktake approval now queues an idempotent in-app notice for the active count initiator; its event policy and template render test passed. | Full stocktake approval and notice worker delivery journey, branch-store variations, independent count reconciliation and device scan round trips. |
| Library and reception | Library loan, renewal, return and reports ran through live APIs. Visitor check-in, retry, QR verification and check-out passed. | Physical scanner, device permissions and complete pickup approval variants. |
| Transport and hostel | Route allocation persisted, and an assigned warden allocated and checked out a fictional bed with persisted clearance. Driver UI tests ran with Expo Location and Task Manager installed. | Background GPS, trip and handover tests on supported devices and hostel lifecycle variants. |
| Documents | Generated 24 student card and certificate variants and seven HR PDF artifacts. Inspected a representative bilingual certificate and a corrected INR payslip. | Browser previews and print review across sizes and roles, and source-record reconciliation for all variants. |
| QR posters | Generated three branded A4 PDF/PNG posters. ZXing decoded each QR to its school-specific reserved `.arclivo.test` download URL. | Download pages and APK retrieval from verified HTTPS school domains, printing and device scan. |
| Visual, localization and offline | Existing component and domain tests ran. Selected PDF layouts and school creation were visually reviewed. | Comprehensive bilingual and theme review, camera permissions, offline mutation/conflict recovery, accessibility and tested load thresholds. |

The full production-mode live API run passed 101 checks in the legacy workflow school. The focused follow-up passed all 38 checks, including leave decision, hostel checkout and examination workspace. The three independent school identity runs passed 76 checks each. The full database suite still contains test fixture failures. Some fixtures try direct user-row writes or protected deletes with restricted runtime credentials, which PostgreSQL denies. The focused school, branch and academic-session RLS suite passed, and the application retains restricted runtime privileges.

## White-label installation and distribution

| School | Android package | QR poster |
| --- | --- | --- |
| GVPS001 | `com.arclivolabs.school.greenvalleypublicschool` | [Green Valley Public School](../../../artifacts/qa/phase-15/posters/GVPS001.pdf) |
| SIS002 | `com.arclivolabs.school.sunriseinternationalschool` | [Sunrise International School](../../../artifacts/qa/phase-15/posters/SIS002.pdf) |
| RAS003 | `com.arclivolabs.school.royalacademyschool` | [Royal Academy School](../../../artifacts/qa/phase-15/posters/RAS003.pdf) |

All three branded APKs built in release mode with the bundled Hermes app and the local QA signature. The build runs without a persistent Gradle daemon and compiles Kotlin in process to avoid the Windows Expo JAR lock. The emulator uses the isolated QA API host alias and grants local network access to the test packages on Android 17. After clearing each app's data, all three APKs opened directly to their school-branded sign-in screen. Each fictional owner authenticated and opened Executive Overview for the corresponding school. The [Android build manifest](../../../artifacts/qa/phase-15/android/build-result.json) and [emulator results](../../../artifacts/qa/phase-15/android/emulator-results.json) identify the exact APKs by SHA-256 and link the results to screenshots. These APKs target the local x86_64 emulator. Physical Android installation and production signing remain release gates.

All three schools passed Chromium production-mode PWA checks for stable manifest ID, school-specific scope and icons, exact active service worker registration, separate versioned cache, 17 viewport widths without horizontal overflow, and school-code sign-in through to the portal. The test used localhost. Physical iPhone Safari installation, Home Screen launch, camera and file handling, safe-area behavior, update, cache separation and logout require device evidence. Public white-label release activation, tenant HTTPS aliases, Android retrieval and the public school website CTA journey remain release gates. [White-label results](../../../artifacts/qa/phase-15/onboarding/white-label-results.json)

## Completion denominators and artifacts

| Measure | Verified | Applicable denominator |
| --- | --- | --- |
| New school creation | 3/3 (100%) | Three requested QA schools through creation and persistence. Activation and provisioning are separate checks. |
| QR poster render and decode | 3/3 (100%) | One generated, decoded poster per specified school. Download retrieval is a separate check. |
| Android application identity | 3/3 (100%) | One unique package and correctly branded Expo configuration per specified school. |
| Android emulator first launch and login | 3/3 (100%) | Direct branded launch after clearing app data and successful fictional owner sign-in through Executive Overview for each signed local QA APK. |
| iPhone PWA browser acceptance | 3/3 (100%) | The three scoped launchers, manifests, icons, live service workers, viewport layouts and owner sign-ins in Chromium. |
| Physical iPhone acceptance | 0/3 (0%) | Physical iPhone installation and runtime check per named school. |
| Role identity coverage | 27/32 (84.4%) | Twenty-six school role keys observed across 25 test personas plus the platform Super Admin. |
| Named school identity API checks | 228/228 (100%) | All 76 checks for each of the three named schools. |
| Legacy school workflow API checks | 101/101 (100%) | All checks in the final production-mode end-to-end API run. |
| Root test passes | 668/699 (95.6%) | All reported root tests including 31 skipped, across 147 files. |
| Mobile test passes | 490/490 (100%) | All reported tests in the Expo Vitest workspace. |
| Production readiness | Release held | The acceptance gates in the release checklist must all pass. |

An overall implementation or verification percentage requires a reviewed checklist with acceptance criteria, an applicable denominator and an execution result per criterion. The generated 1,549-record inventory has no complete mapping from requested actions to these outcomes. The figures above use tested, explicit denominators.

- [Execution checklist](EXECUTION_CHECKLIST.md)
- [Role and workflow matrix](ROLE_AND_WORKFLOW_MATRIX.md)
- [Defect and release blocker log](DEFECTS_AND_BLOCKERS.md)
- [Environment, deployment and recovery checklist](RELEASE_CHECKLIST.md)
- [Machine-readable tests](../../../artifacts/qa/phase-15/test-results.json), [role coverage](../../../artifacts/qa/phase-15/role-coverage.csv), [feature matrix](../../../artifacts/qa/phase-15/feature-matrix.csv) and [readiness](../../../artifacts/qa/phase-15/deployment-readiness.json)
- [QA evidence directory](../../../artifacts/qa/phase-15/)
