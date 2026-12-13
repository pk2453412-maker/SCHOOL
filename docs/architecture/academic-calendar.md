# Academic Calendar Architecture

- **Internal vs Public Separation (`academic_calendar_items`, `academic_holidays`)**: Extends `getSchoolCalendarFeed` to surface `INTERNAL_ACADEMIC_CALENDAR` (staff meetings, PTM prep, internal deadlines) and `ACADEMIC_HOLIDAY` entries strictly to authorized authenticated ERP users (`school.calendar.view` / `academics.view`).
- **Privacy Guarantee**: Internal academic calendar items marked `visibility = 'INTERNAL'` never render in unauthenticated public CMS site event feeds.
- Supports working-day exceptions (`is_working_override = true`) and multi-view agenda/week/month filtering in the UI.
