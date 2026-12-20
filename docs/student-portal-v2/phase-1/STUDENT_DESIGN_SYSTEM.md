# Student Design System

Scoped strictly to `.student-theme` in `apps/web/src/features/student-portal/student-portal.css` so School Admin, Principal, Teacher, Parent, HR, Platform Admin, Marketing, and Sales portals remain completely untouched.

## Color Tokens

### Light Theme
- Background: `#F6F7FB`
- Surface / Card: `#FFFFFF`
- Primary text: `#182230`
- Secondary text: `#667085`
- Border: `#E4E7EC`
- Primary accent: `#4338CA`
- Success: `#16865D`
- Warning: `#B7791F`
- Error / Destructive: `#DC3545`

### Dark Theme
- Background: `#101114`
- Surface / Card: `#191B20`
- Elevated / Popover: `#202329`
- Primary text: `#F4F5F7`
- Secondary text: `#A1A7B3`
- Border: `#30343B`
- Primary accent: `#A5B4FC`

## Typography
- Sans stack: `Inter, "Noto Sans Devanagari", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` (supports English and Hindi cleanly).
- Page title: 26–30px semibold, tight tracking.
- Section heading: 17px semibold.
- Body text: 14px regular/medium.
- Navigation label: 13.5px.
- Supporting metadata: 11–12px.
- Primary metric: 28–30px semibold with `font-variant-numeric: tabular-nums`.

## Reusable Components (`apps/web/src/features/student-portal/`)
- `StudentPortalShell` — desktop collapsible sidebar + mobile drawer + 5-item mobile bottom bar + contextual search dialog.
- `StudentSidebar` — school logo (with monogram fallback), school name, "Student Portal" label, collapsible groups, outline icons, tooltips when collapsed.
- `StudentHeader` — page title, academic context (`Class · Session`), search trigger, theme toggle, notification center, `StudentProfileMenu`.
- `StudentPageHeader`, `StudentMetric`, `StatusIndicator`, `StudentSection`, `StudentSearchInput`, `StudentTabs`, `StudentSkeleton`, `StudentEmptyState`, `StudentErrorState`, `DocumentRow`.
- `NextClassPanel`, `DailySchedule`, `AssignmentList`, `AttendanceSummary`, `UpcomingExamList`, `AcademicPerformanceSummary`, `AnnouncementList`, `StudentQuickActions`.
