# Student Portal UI audit

## Source review

- Website uses a responsive Student shell, mobile navigation, service capability gates and separate academic/student service views.
- PWA shares the Student website route tree and web components; no separate PWA Student app routes exist.
- Android has a native Student shell with five primary tabs, a More workspace, accessible error/loading states, local homework drafts and an offline cache for selected non-sensitive data.
- Dashboard prioritizes schedule/exam state, homework, attendance, examinations and recent tasks.
- When optional dashboard calls fail, Android now receives a section-unavailable list and shows a warning instead of silently displaying the fallback as complete data.

## Visual status

| Viewport / device | Website | PWA | Android |
| --- | --- | --- | --- |
| 360px | NOT TESTED | NOT TESTED | NOT TESTED on device |
| 390px | NOT TESTED | NOT TESTED | NOT TESTED on device |
| 768px | NOT TESTED | NOT TESTED | NOT APPLICABLE as native viewport |
| 1024px | NOT TESTED | NOT TESTED | NOT APPLICABLE as native viewport |
| 1366px | NOT TESTED | NOT TESTED | NOT APPLICABLE as native viewport |
| 1920px | NOT TESTED | NOT TESTED | NOT APPLICABLE as native viewport |

No authenticated browser or Android screenshot is claimed. The synthetic HTML capture suite passed for 34 Student screen/theme/language states, including the dashboard partial-data warning; these files are automated UI evidence, not real device/browser rendering checks. Captures are under `artifacts/qa/mobile-v2-phase4/phase05-student/html`.

## Follow-up visual checks

- Check attendance calendar, homework attachment controls, result tables, fee rows and document previews at all six web/PWA widths.
- Check Android keyboard, safe areas, file/camera picker, long histories and offline warning states on a device.
- Verify school logo, colors, student photo and school/session identity using multiple isolated school accounts.
