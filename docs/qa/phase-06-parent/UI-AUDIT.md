# Parent Portal UI audit

## Source review

- Website has 23 Parent route files and five navigation groups. The responsive Parent shell includes a desktop sidebar, mobile drawer, five-item bottom navigation and a shared child switcher.
- Android has 21 Parent-specific screen route files plus its tab layout. Five primary tabs are Home, Academics, Fees, Updates and More; additional flows open as deep screens.
- Website and PWA use the same Parent pages. School branding is passed from the active workspace to the web shell; native branding comes from the mobile bootstrap.
- The Android Parent dashboard now displays an accessible warning when optional server sections fail instead of presenting their empty fallback as complete data.
- The web fee selector now follows and updates the shared child selection so its payment context agrees with the portal shell.

## Responsive and visual evidence

Requested widths (360, 390, 768, 1024, 1366 and 1920 px) were not visually exercised. An authenticated browser session and browser automation surface were unavailable after the app restart. There are no before/after screenshots in this report; screenshot folders contain blocker notes only. No visual or accessibility claim is inferred from source inspection.

## Remaining visual checks

- Verify drawer, sidebar, bottom navigation, child switcher, dashboard cards, finance table and dialogs at all six requested widths.
- Verify contrast, focus order, keyboard navigation, dropdown behavior and safe-area spacing in a real supported browser.
- Verify Android touch target sizes, system back, keyboard resize, camera/file pickers and document/PDF handling on an emulator or test device.
