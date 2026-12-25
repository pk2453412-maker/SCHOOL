# Student Portal bug tracker

Issues are marked confirmed only when supported by code behavior and a focused regression. DB/browser/device tests are recorded separately.

| ID | Priority | Problem | Root cause | Fix | Retest |
| --- | --- | --- | --- | --- | --- |
| STD-001 | P2 | At the exact end minute of the last class, Android dashboard status remained “Classes in progress”. | School state used `currentMinutesOfDay <= lastEnd`, while each period is end-exclusive. | Extracted `getStudentScheduleState`; the end minute now yields `AFTER_SCHOOL`. | PASS: exact-boundary regression test and full repository suite. |
| STD-002 | P1 | A failed mobile timetable query was silently changed into a UTC date, 08:00 time and empty schedule. | Dashboard used a fabricated fallback object, making a service failure look like an empty school day. | Removed timetable fallback. The dashboard request now returns its error to the existing retry/error UI. | PARTIALLY VERIFIED: source/typecheck; live failure simulation blocked by unavailable DB/runtime. |
| STD-003 | P2 | Other dashboard query failures could silently appear as zero attendance, no homework/results, no notices, or no campus services. | Several optional queries caught all errors and returned empty data without telling the student. | Optional fallback paths now return an `unavailableSections` signal; Android displays an accessible warning and refresh guidance. | PASS: fallback helper test and synthetic dashboard warning capture; runtime outage simulation not run. |

No other issue is marked confirmed from source presence or an unavailable test environment alone.
