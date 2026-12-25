# Employee attendance tests

## Change and regression evidence

- Mobile school-calendar date helper: an instant that is Dec 24 in UTC and Dec 25 in Asia/Kolkata produces each expected date.
- Mobile time helper: ISO punch timestamp converts to 08:42 in Asia/Kolkata; an existing `HH:mm:ss` value remains compatible; malformed input returns no time.
- HR attendance component uses server summary counts, reports total employee count, renders page count, formats check-in/out and worked minutes.
- `/attendance/employees` API accepts page and pageSize. Service clamps page size to 1–100, clamps page to the filtered employee range, returns all-filtered count and status/incomplete-checkout aggregates.

Focused mobile HR tests cover school-calendar dates, local punch times, summary totals and page count; the complete mobile suite passed 500/500. Server database query behavior and 50/200/500/1,000/5,000 employee data volume remain unverified against PostgreSQL.
