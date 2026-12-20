# Accessibility Report — Student Portal 2.0 (Phase 1)

*Note: Automated and visual verification reflects WCAG 2.2 AA design principle adherence; formal certification requires independent manual assistive-technology auditing.*

## Implemented Controls & Patterns
- **Skip Link**: `Skip to main content` link (`#student-main-content`) at the top of `StudentPortalShell`.
- **Landmarks & Semantic Headings**: `<aside>`, `<header>`, `<nav>` with distinct `aria-label` values, `<main id="student-main-content">`, single `<h1>` per page, logical `<h2>`/`<h3>` hierarchy.
- **Keyboard Navigation**:
  - Contextual `StudentSearchDialog` supports `Ctrl/Cmd + K`, `ArrowUp`/`ArrowDown`, `Enter`, and `Escape`.
  - Accessible `role="tablist"` / `role="tab"` (`aria-selected`) across Homework, Timetable, Learning, Examinations, Calendar, and Documents.
  - Visible `:focus-visible` outlines using `--ring` (`#4338CA` light, `#A5B4FC` dark).
- **Non-Color Status Indicators**:
  - `StatusIndicator` pairs color with icons and explicit text labels (*Overdue*, *Due today*, *Upcoming*, *Sub*, *Now*, *Grade A*).
  - Monthly Attendance Calendar pairs color tints with explicit codes (`P`, `A`, `L`, `LV`, `HL`) and full `aria-label` dates/statuses.
  - Progress bars include `role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, and text summaries.
- **Reduced Motion**: Existing global `@media (prefers-reduced-motion: reduce)` rule respected; no looping animations or decorative pulses on resting UI.
- **Hindi & English Readability**: Sans stack includes `"Noto Sans Devanagari"` fallback; Devanagari labels render without clipping.
- **Color Contrast**: Primary text `#182230` on `#FFFFFF` / `#F6F7FB` (light) and `#F4F5F7` on `#191B20` / `#101114` (dark) exceed 13:1 contrast; secondary text `#667085` on `#FFFFFF` meets ~4.8:1 (AA).
