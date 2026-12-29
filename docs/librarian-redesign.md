# Library Desk redesign

The website, installed iPhone PWA and Expo app use the same school library API. The approved visuals define the layout. Names, counts, eligibility and timestamps come from the signed-in workspace.

| Phase | Work | Completion check |
| --- | --- | --- |
| 1. Dashboard | Forest sidebar, greeting, quick actions, daily counts, alerts, recent activity and navigation. Use branch permissions and school time. | Check dashboard data and navigation on each layout, with empty, denied and error states. |
| 2. Circulation | Implement the scanner and loan review designs. Check manual entry, camera fallback, member eligibility, issue, return, renew, holds, duplicate submissions and fine quotes. | A transaction changes stock and member history exactly once. Recheck local dates on writes. |
| 3. Catalog and members | Unify book, copy, accession, barcode, member and policy lookup. Check editing, search, pagination and role restrictions. | Find the same copy and borrower across platforms and prevent cross-branch access. |
| 4. Operations | Verify reservations, overdue follow-up, fines, acquisitions, stock counts, lost or damaged copies, reports and notifications. | Reconcile records and exports with circulation and inventory. |
| 5. Release verification | Run authenticated end-to-end tests, Hindi and English, dark mode, offline and recovery, accessibility, Android build, installed PWA and physical camera checks. | Record results, unresolved issues and release decision per platform. |

Phases 1 through 4 are implemented. Physical device and authenticated release checks remain in Phase 5.

## Phase 1 verification

- The website and PWA share a responsive dashboard. The native app shares the greeting and overview contract. The school or branch timezone determines the local date. The server stores issue and return instants separately from date-only due dates.
- The dashboard merges recent issues and returns by loan ID and keeps the latest eight. An older loan returned today appears in the list. A librarian with view access and no write permissions sees the counts without issue or return shortcuts.
- Phase 1 covered title, author and ISBN search. Phase 3 extended this to members and physical copies.
- `pnpm exec vitest run --config vitest.librarian.config.ts` passed 59 tests in 11 files. Coverage includes mocked API and database calls, the mobile home component, branch filtering, time boundaries, access states, links and retries.
- Chromium rendered the development preview with fixture data at 320, 390, 768, 1024 and 1360 pixels. No page scrolled horizontally. Checked 21 sidebar destinations for presence, Hindi with dark styling, zero libraries and retry after a failed request. Captures are under `artifacts/qa/library-desk-phase1/`.
- Project-wide type checks still report errors outside the librarian files, including conflicting shared exports and duplicate translation keys. The local checks do not establish authenticated database writes, Android device behavior or installed iPhone PWA behavior. Recheck these before release.

## Phase 2 circulation

- The website and PWA use `/portal/library/issue` with Issue, Return, Renew and History views. The Expo Scan tab also has Find copy. The shared design uses 17 px panels and keeps the dashboard illustration off.
- Camera scans and keyboard input use physical copy identifiers. Ambiguous matches require a unique code. The browser decodes on device with a local fallback. Member search and student card verification are scoped to the selected library. The school calendar controls membership validity, card expiry, due dates and overdue quotes.
- Issue uses an idempotency key. A retry for the same member and copy can replay the original loan after acquiring row locks. Renew requires the original ISO `expectedDueAt` value. Deploy updated clients with this API. Return requires a condition. Damaged copies remain unavailable and a good return can go to the next reservation. The fine is a quote. No payment is collected.
- The librarian Vitest profile passed 80 tests across 14 files. The Chromium preview used fixture API responses at 320, 390, 768 and 1360 px. It decoded Code 128 from a synthetic video stream with the native detector disabled, stopped the stream, recovered from camera denial, submitted the three review flows, checked history, blocked offline scans and rendered Hindi with dark styling.
- A separate integration check used a disposable PostgreSQL 18 cluster, the Prisma schema, an isolated school and branch, tenant transactions and real audit writes. Concurrent duplicate requests produced one loan, one renewal, one return and three audit rows. The check verified preview dates, stock and member capacity. The fixture supplied the actor and access context. It did not test real sign-in, deployed migrations, physical cameras or an installed PWA. Evidence is under `artifacts/qa/library-desk-phase2/`.
- Project type checks report unrelated errors in student profile, parent meetings and shared exports. The librarian checks exclude work on those modules.

## Phase 3 catalog, copies and members

The approved preview covered the dashboard and circulation. The new collection screens extend its green palette, typography, rounded panels and navigation. The website and PWA share the same responsive views. Expo uses native controls.

- Books are school catalog records. A book search matches title, subtitle, author, category, ISBN, barcode or accession. Stock and copy matches are filtered by visible branches. The Copies and Members tabs use the selected library. Search text carries across tabs on the web. Search suggestions for people use the selected library, initially the first accessible library. CSV exports include the currently loaded rows.
- Book editors support title, authors, grade, language, description, edition, ISBN, publisher, publication year and category. Editing an edition also edits shared title fields. Add copies with a physical code or generate sequential labels. Manual and generated copy identifiers are checked across the school to avoid collisions in the shared scanner. Location can change on an active loan. Condition is recorded at return. Damaged stock stays unavailable.
- Managing books and members requires `library.manage_books`. The registration search includes active students and employees who are not already members of that library. Branch libraries match the person's current branch. The teacher option also checks teacher eligibility. Membership edits preserve the linked identity and use the original update timestamp to reject stale changes. Closing a membership requires resolving active loans and holds first.
- The librarian Vitest suite passed 98 tests in 17 files. It covers browser and native component behavior, permission gates, validation, inventory filtering, pagination and prior circulation checks. Chromium used fixture responses at 320, 390, 768 and 1360 px. It exercised six create or edit operations, ISO date handling, invalid ISBN, search and Hindi dark mode. Captures and logs are under `artifacts/qa/library-desk-phase3/`.
- An isolated PostgreSQL integration test used the Prisma schema and actual tenant transactions with a fixture actor and a test branch authorization boundary. It exercised two branches, stock counts, hidden identifiers, duplicate ISBN and membership checks, concurrent registration, stale edits, copy paging, loan guards and a return. Login, deployed access policies, real Android and installed PWA behavior still require release verification. The PostgreSQL adapter emitted a client query deprecation warning. Project type checks still include unrelated failures in shared exports and other portals.

## Phase 4 operations

- Reservations use the selected library, edition and active member. Immediate holds and queue handoffs notify linked accounts that accept in-app library notifications. Expired holds can be released from the queue. A held copy must be released before repair or withdrawal.
- Overdue returns require the observed condition. The existing fine policy produces estimates and return quotes only. The desk does not post fees or collect money. Lost, damaged and repaired copies keep their history.
- Receipt lines use the school's currency precision. The desk records one edition per receipt with 1–100 copies. Duplicate reference and date checks cover the selected library's latest 50 receipts. Stock verification previews results before audit submission. Repeated scans, unknown codes, known losses and on-loan copies are separate. No discrepancy changes a copy automatically.
- Reports count activity by school-local calendar date. CSV and PDF exports require the export grant and use the applied date range. Library notifications use the signed-in recipient and a separate unread count. The account inbox remains available.
- Chromium exercised eight views with fixture responses at 320, 390 and 1360 px, including reservation entry, stock preview and save, condition selection, repair, receipt entry and notification read. Evidence is in `artifacts/qa/library-desk-phase4/`.
- Isolated PostgreSQL 18 checks exercised tenant transactions, queue handoff, duplicate submissions, notification preferences, quote reconciliation, copy recovery, stock history and report output. The fixture supplied identity and branch access. Production permissions, device sharing, camera hardware, installed PWA behavior and live delivery remain Phase 5 checks.


## Phase 5 verification

- The librarian suite passed 111 tests across 20 files. The Android Expo export produced a Hermes bundle. This is a JavaScript export and does not establish that a signed or installed Android application works.
- The isolated QA database was migrated and populated with fictional accounts. Authenticated librarian, student and parent API tests passed for catalog, card, issue, retry, renewal, return, reservations, damage, loss, stock, acquisition, reports and CSV/PDF exports.
- Chromium exercised operations at 320, 390 and 1360 pixels with fixture responses. A separate browser test manually registered the service worker and verified the manifest, offline fallback, reconnect and absence of private portal or API data in Cache Storage.
- Real Android device, camera and sharing, installed PWA and authenticated browser UI checks remain outstanding. The service worker check used manual registration. The release decision remains pending these checks.
- Logs and screenshots are in `artifacts/qa/library-desk-phase5/`. The isolated authenticated API record is in `artifacts/qa/mobile-v2-phase5-6/api-2026-12-29T07-41-34.038Z.json`.
