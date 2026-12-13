# Visual Timetable Builder

`TimetableBuilder` (`apps/web/src/features/academics/components/TimetableWorkspaceComponents.tsx`) renders a centralized weekly grid supporting:
- **Accessible Scheduling**: Pointer drag-and-drop alongside full keyboard slot selection, `TimetableInspector` teacher/room/lock editing, and one-click move buttons on open slots.
- **History & Protection**: Bounded Undo/Redo client stack, visual lock indicators (`isLocked`), and non-schedulable break/assembly cell guards.
- **Optimistic Concurrency**: `saveTimetableVersionEntries` checks `expectedLockVersion` using `FOR UPDATE` locking and rejects stale edits (`409 STALE_LOCK_VERSION`) as well as direct edits against immutable published versions (`409 IMMUTABLE_VERSION`).
- **Mobile Adaptation**: Switches from full multi-day desktop table matrix to focused single-weekday agenda tabs on small screens.
