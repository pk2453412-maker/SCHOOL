# Phase 18 — Security Guard UI & UX Audit

**Platforms Audited:** Website & PWA (`apps/web/src/features/operations/FrontOfficePortal.tsx`), Android App (`apps/mobile/app/(receptionist)/*`).

---

## 1. Website & PWA UI Improvements (`FrontOfficePortal.tsx`)
1. **At-a-Glance Security Gate KPIs:** Added 4 responsive summary cards (`sm:grid-cols-2 lg:grid-cols-4`) surfacing Checked-In Visitors (with expired pass warning count), Pending Student Pickups, Active Hostel Gate Passes, and Open Found Property.
2. **Pass Verification Clarity:** Added an inline `Verify visitor pass token` card supporting `VISITOR:<uuid>` or raw UUID with `ACTIVE` / `EXPIRED` / `CHECKED_OUT` / `NOT_FOUND` badges and a contextual `Check out` button for active/expired visitors still checked in.
3. **Human-Readable Safety Context on Pickup Desk:** Replaced opaque `studentId` / `guardianId` strings with Student Name + Admission Number (`Rohan Mehta (ADM-101)`), Authorized Guardian + Relationship, formatted consent timestamp in school timezone, `VALID` vs `REVOKED — HOLD` status indicator, and a hard disabled state on `Verify and release` whenever authorization is revoked.
4. **Responsive Layout:** Wrapped all 5 `DataTable` panels in `overflow-x-auto` containers and stacked forms/grids cleanly across desktop, tablet, and mobile PWA breakpoints (`xl:grid-cols-*`, `sm:flex-row`). Live Playwright visual verification in headless Chromium was **BLOCKED** due to DB unavailability for portal login.

---

## 2. Android UI & Accessibility Audit (`apps/mobile`)
1. **QR & Manual Pass Scan Feedback (`visitors.tsx`):**
   - `VisitorQrScanner` uses `expo-camera` `CameraView` (`facing="back"`, `barcodeTypes: ["qr"]`), debounces duplicate frame scans (`1500ms`), auto-closes camera on `AppState !== "active"`, and provides manual `VISITOR:<uuid>` / `GATEPASS:<num>` entry + iOS/Android `Linking.openSettings()` shortcut when camera permission is denied.
   - Scan results now distinguish `Not Found`, `Checked Out`, `Authorization Revoked`, `Pass Expired`, and `Pass Valid` instead of showing a misleading `"Pass Expired"` label for all failures.
2. **Student Early Departure & Hostel Gate Pass Review (`pickup-releases.tsx`):**
   - Displays persistent safety banner (`Guardian Consent + Independent ID Check Required`) and filter chips (`Pending`, `Released`, `Rejected`, `All`).
   - Disables `Verify ID & Release` when `authorizationValid === false` or `canReleaseByCurrentUser === false`.
   - Hostel Gate Pass rows flag expired passes (`Pass Expired`) and open a read-only detail `BottomSheet` reminding staff that Warden approval & ID inspection are required.
3. **Bilingual EN/HI & Touch Targets:** `useReceptionistLocale()` provides complete Hindi strings (`receptionist-locale.ts`), and `@/design-system` enforces minimum 44pt/48dp touch targets (`tests/mobile-design-system-a11y.test.tsx`: 5/5 PASS; `tests/phase09-receptionist.test.tsx`: 9/9 PASS). Live Android APK / emulator camera test: **BLOCKED** (`adb`/emulator absent).
