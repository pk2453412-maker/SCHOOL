# Shifts, Working Days & Period Timings

- **School Shifts (`school_shifts`)**: Supports staggered branch & grade shifts (e.g., 08:00–13:30 Morning vs 09:00–15:00 Regular) storing explicit minute intervals (`start_minute`, `end_minute`).
- **Working Day Configs (`working_day_configs`)**: Configurable weekdays (`0..6`), alternate Saturday patterns (`EVERY`, `ODD`, `EVEN`, `CUSTOM`), and timezone-aware overrides.
- **Period Bell Templates (`period_templates`, `period_slots`)**: Rejects overlapping period time ranges at Zod schema validation and marks non-instructional intervals (`ASSEMBLY`, `SHORT_BREAK`, `LUNCH`) with `is_schedulable_teaching = false` so ordinary teaching sessions can never be scheduled inside breaks.
