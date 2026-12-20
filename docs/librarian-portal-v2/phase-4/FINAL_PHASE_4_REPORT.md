# Phase 4 final verification

**Phase 4 status — PARTIAL**  
**Overall release readiness — NOT READY**

The dedicated Librarian web portal and mobile desk build against the shared ERP. The verified local evidence covers navigation, barcode encoding and decoding, core circulation and student/guardian readback. The remaining gates include production web build status, native installation, physical-device and Safari testing, complete multi-branch/concurrency and accessibility execution, and posted finance integration.

| Area | Result and evidence |
|---|---|
| Phases 1, 2 and 3 | Dedicated web shell, library ERP and dedicated mobile routes inspected. Unsupported ledger and digital-resource scope is recorded. |
| Mobile typecheck and tests | PASS — 98 tests across 23 files. |
| Focused Library, web and white-label regression | PASS — 56 tests across 9 files. |
| Android JS export and APK | PASS — embedded debug APK `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`, x86_64, school QA ID `com.arclivo.school.sunrise.qa`, Sunrise Public School label. |
| APK install and Android execution | BLOCKED — ADB reported offline for the existing emulator and a separate read-only AVD. No native camera or hardware result. |
| Barcode labels | PASS — six Code 128 labels independently decoded from the rendered Phase 2 sample. Printed labels, camera decoding and torch use require physical checks. |
| Student card | PASS — isolated ERP resolved an active fictional card and rejected the revoked card. Physical card camera scan is untested. |
| Browser | The initial 390 px browser run rendered home, catalog, issue and overdue. It detected width expansion in catalog and issue. See `browser-observations.json` and any focused retest. |
| iPhone | School manifest generator tests passed. Installed iPhone, physical Safari, camera and push verification are blocked by device availability. |
| Database | Additive library history migration applied to the isolated QA database. Restricted actor/table grants preserved. |
| Accessibility and performance | Browser recorded visible control candidates, viewport/scroll width and local dev timing. Exhaustive interaction coverage, assistive technology and production performance were not measured. |
| Finance | Quote-only estimates and recorded return quotes. No posted library ledger, Accountant settlement or receipt was verified. |
| Digital resources | Existing authorized LMS path. No separate library digital repository exists. |

## Local demonstration

1. Start the isolated Compose QA services and apply migrations with `pnpm qa:setup`. The command verifies the QA marker before migration. Provision the fictional accounts with `pnpm qa:mobile:seed`.
2. Set `NEXT_DIST_DIR=.next-qa-library` for a separate dev output and run `pnpm qa:mobile:web`. Open `http://127.0.0.1:3001/login?schoolCode=SPS-DEMO-001` and use the fictional Librarian account `librarian@sunrise-demo.local`. The local seeder stores credentials in its ignored account file.
3. Open `/portal/library`. Search for a fictional title and open its record. Review a loan, change a return condition, and preview stock observations before saving.
4. Rerun `pnpm qa:mobile:integration --library-desk-only` against that isolated origin to exercise circulation, card verification, student/guardian readback, stock history, acquisition and export. Run `node scripts/qa/librarian-mobile-web.mjs --catalog-retest` for the focused layout and title-link workflow.
5. For Android, connect a device that appears as `device` in ADB and install the available QA debug APK. Its local API origin uses the standard emulator host alias, `http://10.0.2.2:3001`.

## Evidence index

- [Feature inventory](02_COMPLETE_FEATURE_INVENTORY.csv), [web route and control matrix](03_WEBSITE_ROUTE_AND_CONTROL_MATRIX.csv) and [mobile route and control matrix](04_MOBILE_ROUTE_AND_CONTROL_MATRIX.csv).
- [Defect register](20_DEFECT_REGISTER.csv), [database readiness](22_DATABASE_AND_CONFIGURATION_READINESS.md) and [release gates](23_PRODUCTION_RELEASE_GATE_REPORT.md).
- `artifacts/qa/librarian-phase4/` contains browser measurements, screenshots and document QA output. `artifacts/qa/librarian-phase3/` contains the native build evidence. `artifacts/qa/mobile-v2-phase5-6/` contains the isolated API reports.

## Remaining release requirements

Complete the browser/control coverage, production build and deployment configuration checks, signed school APK, APK install and camera verification, physical iPhone and push testing, branch and concurrency stress cases, and production-scale accessibility/performance. Decide and implement the applicable finance and digital resource scope before claiming end-to-end parity for those modules. No deployment or publication was authorized or performed.
