# Teacher Portal UI audit

## Source review

- The web Teacher workspace is a role-aware, responsive portal with a desktop sidebar, mobile drawer and bottom navigation.
- Website and PWA share Teacher pages and branding components. There is no separate PWA Teacher page implementation.
- Android uses a dedicated Teacher route group and five-tab shell instead of copying the desktop layout.
- Dashboard actions prioritize attendance, homework review/creation, marks, timetable and lesson plans.
- Current class and next class are separate dashboard surfaces after the Phase 4 change. They remain links to the Teacher schedule.
- Hindi dashboard labels were added for “Current Class” and “Now”.

## Visual status

| Viewport | Website | PWA | Android |
| --- | --- | --- | --- |
| 360px | NOT TESTED | NOT TESTED | NOT TESTED |
| 390px | NOT TESTED | NOT TESTED | NOT TESTED |
| 768px | NOT TESTED | NOT TESTED | NOT TESTED |
| 1024px | NOT TESTED | NOT TESTED | NOT TESTED |
| 1366px | NOT TESTED | NOT TESTED | NOT TESTED |
| 1920px | NOT TESTED | NOT TESTED | NOT TESTED |

No before/after screenshot is claimed: authenticated browser and Android device access were not available to this audit. The after-state is covered by source and component tests only.

## Follow-up visual checks

- Check dashboard cards, long class/subject names and action grid at all six widths.
- Verify side drawer, bottom tabs, keyboard avoidance, long student lists and modal positioning on mobile.
- Check contrast in school light/dark themes and school logo/name rendering.
