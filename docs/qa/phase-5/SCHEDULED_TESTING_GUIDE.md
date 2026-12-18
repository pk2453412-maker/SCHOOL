# Scheduled testing guide

## Requirements

Schedules are available under `/admin/qa/schedules` to a verified Super Admin with QA manage permission. They are backed by the existing BullMQ QA queue, not a web process timer. Only the four profile IDs in the fixed registry can be scheduled. Newly created schedules default to paused.

Before enabling a schedule, provision and verify the dedicated QA database, Redis, app origin, and storage. Follow [Phase 4 worker setup](../phase-4/QA_WORKER_SETUP.md) and [environment isolation](../phase-4/QA_ENVIRONMENT_ISOLATION.md). The environment must report `VERIFIED`; the worker independently checks a fresh attestation again before execution.

## Create and operate

1. Open `/admin/qa/schedules` as a Super Admin.
2. Enter a descriptive name, an approved profile, a five-field cron expression, and an IANA timezone such as `Asia/Kolkata` or `UTC`.
3. Create the schedule paused, review the summary and next run time, then enable it.
4. Use pause to stop future occurrences. Edit changes the cron/profile/timezone and updates the same scheduler key. Remove deletes the schedule and removes its scheduler entry.
5. Review latest result and run history from the schedule row and `/admin/qa/history`.

Example daily at 02:00 India time: `0 2 * * *`, timezone `Asia/Kolkata`.

## Safety behavior

- Invalid cron syntax, invalid timezones, and unregistered profiles are rejected.
- A missing or blocked QA environment prevents enabling a schedule.
- Queue registration errors fail closed; a schedule is not left enabled if registration fails.
- Worker concurrency is one. A scheduled tick that sees any active QA run is recorded as blocked rather than overlapped.
- Duplicate scheduler registrations use `qa-schedule:<scheduleId>` and `upsertJobScheduler`.
- Scheduled test execution still goes through the same QA isolation verifier and current permission check.
- Notifications for a blocked or finished scheduled run follow the schedule preference and in-app category preferences.

## Recovery

After Redis loss or worker downtime, first inspect the schedule's stored enabled state and the QA queue. This version does not perform automatic startup reconciliation of enabled records into Redis. Review `/admin/qa/schedules`, pause/enable the schedule to re-register it, then confirm the next occurrence. Do not edit Redis keys manually.

The cron parser computes the next occurrence within a seven-day horizon. Monthly schedules with no next occurrence in that horizon are rejected; use a weekly or daily schedule for recurring operations. Keep resource-heavy profiles out of overlapping maintenance windows.

## Current limitation

The schedule UI and persistence are implemented, but no QA PostgreSQL/Redis environment is configured in the development checkout; no schedule has been created or executed here. Phase 5 focused unit tests cover cron validation and deterministic occurrence IDs, not a live BullMQ schedule lifecycle.
