# Mobile functional tests

- **PASS** `pnpm --filter @arclivo/mobile lint` (the mobile lint script runs TypeScript).
- **PASS** `pnpm --filter @arclivo/mobile test` with 98 tests in 23 files, including role navigation and scanner identifier tests.
- **PASS** Focused library, Librarian Portal, Student Portal, Parent Portal, notifications and school application regression run with 48 tests in 8 files.
- **PASS** `pnpm --filter @arclivo/mobile export:android` for the Librarian desk bundle.
- **FAIL** `expo install --check` identified existing SDK version differences in shared dependencies including Expo, Router, Notifications, Worklets and TypeScript. Expo Camera was not on the mismatch list.
- See the final matrix for connected ERP, Android installation, browser and physical camera results.
