# Workflow Scheduling & Missed-Run Recovery

Schedules are persisted authoritatively in PostgreSQL `auto_schedules` rows rather than solely inside Redis delayed keys.

## Timezone & DST Handling
- `computeNextCronRunUtc` evaluates validated 5-field cron expressions (`min hour dom month dow`) against the configured school IANA timezone (default `Asia/Kolkata`) via `Intl.DateTimeFormat` and converts the next trigger slot to UTC.
- Duplicate executions are prevented via `lastScheduledSlotKey` and unique idempotency keys.

## Missed Recovery Policies
`evaluateMissedScheduleRecovery` enforces one of four explicit strategies:
1. `SKIP_MISSED` (default): advances next run without backlog burst.
2. `RUN_ONCE_AFTER_RECOVERY`: runs only the latest missed slot once.
3. `CATCH_UP_BOUNDED`: catches up a strict maximum bounded count (`<= 5-10`) to prevent thundering-herd job storms.
4. `MANUAL_REVIEW`: flags missed intervals for operator action.
