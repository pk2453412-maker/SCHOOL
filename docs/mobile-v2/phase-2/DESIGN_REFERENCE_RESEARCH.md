# Mobile Design Reference Research (Phase 2)

Study of established native productivity, academic, and system design patterns applied to craft an original Arclivo School Cloud mobile design system without copying proprietary assets or layouts.

## Reference Patterns Adopted
1. **Linear Mobile**
   - *Patterns adopted*: High information density without clutter; uppercase tracked `micro` section headers above hairline-divided `SurfaceGroup` rows; soft `#F7F8FA` / `#101114` slate surfaces instead of stacked bordered boxes; single-line list metadata with status indicators cleanly right-aligned.
2. **Google Classroom**
   - *Patterns adopted*: Chronological task & coursework clarity for students/parents; single-purpose Homework/Tasks & Classes tabs; clean assignment status pills (`Pending`, `Submitted`, `Graded`) and distraction-free attachment upload controls.
3. **Apple Health**
   - *Patterns adopted*: Focused 2x2 summary `MetricTile` grids paired with large `tabular-nums` primary statistics (`94.6%`, `428`, `₹12,500.00`), generous section gaps (`20px`), and non-decorative charts inside `ChartContainer`.
4. **Google Calendar**
   - *Patterns adopted*: Mobile-native `Day | Week | Agenda` segmented schedule switcher (`ScheduleCalendar` & `AgendaList`) replacing dense horizontal desktop timetable tables, paired with compact 6-day pill selector and vertical period accent bars.
5. **Notion Mobile & Todoist**
   - *Patterns adopted*: Clean hierarchical drill-down inside `More` / `Settings` lists (`Account`, `Preferences`, `Support`, `Session`); single-tap actionable rows with subtle press feedback and bottom-sheet pickers (`SelectInput`, `BottomSheet`, `ActionMenu`) for secondary filtering/actions.
6. **Material Design 3 & Apple HIG**
   - *Patterns adopted*: Minimum `48dp` (`>= 44pt`) touch targets on interactive buttons/rows/switches, semantic color tokens for Light & Dark modes, system font scaling without clipped text, safe-area insets across notch/cutout/Android gesture bars, and non-color icons/labels inside `StatusIndicator`.

## Anti-AI Design Constraints Enforced
- Removed generic `"Welcome, ..."` hero banners, marketing subtitles, oversized headers, and repeated school identity cards.
- Eliminated cards-inside-cards (replaced nested boxes with clean `SurfaceGroup` + hairline `ListRow` lists).
- Zero emoji icons anywhere; single unified outline `lucide-react-native` (`strokeWidth: 1.75`) icon system across tabs, rows, and alerts.
- Zero gradient fills, fabricated stats, or dead placeholder links.
