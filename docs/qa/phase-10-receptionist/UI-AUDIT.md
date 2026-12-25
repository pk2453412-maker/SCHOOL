# UI audit

## Website / PWA

- Dedicated Front Office page is a compact operational desk with visitor table, check-in form, appointment list/actions, student pickup release desk and lost-and-found workflow.
- Entry form fields match the current schema; richer requested fields (photo, vehicle, department, accompanying visitors and visit duration) are not supported by the current model.
- Appointment and found-property datetime inputs now interpret entered wall time in the school timezone; visitor, appointment and found-property timestamps render in that timezone as well.
- Page access now checks `visitors.view` before mounting the interactive component.
- Existing single-file component is highly compressed, but this task kept its established layout to avoid a broad rewrite. No before/after visual screenshots are available because an authenticated browser session was not launched.

## Android

- Five bottom tabs and four secondary screens provide mobile navigation.
- Visitor, enquiry, appointment and pickup flows use existing cards/bottom sheets and have automated mobile component coverage.
- Appointment date entry, Today filtering and displayed timestamps now use school timezone.
- No emulator or device was available to inspect touch targets, camera, hardware back, status-bar safe areas, offline behavior or Android crashes.

## Visual evidence

`screenshots/before` and `screenshots/after` contain evidence instructions only; no synthetic authenticated runtime screenshots were captured. No personal or production data was used.

