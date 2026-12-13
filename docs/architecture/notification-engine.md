# Notification Engine & Category Matrix

- **Expanded Notification Categories**: `@arclivo/notifications` (`packages/notifications/src/index.ts`) supports all 23 active school ERP categories including `attendance`, `fees`, `examinations`, `homework`, `lms`, `transport`, `hostel`, `library`, `communication`, and `announcements` (`0` planned categories).
- **Privacy-Safe Copy**: Notification titles and bodies generated via `buildCommunicationNotificationSeeds` guide guardians/students into authenticated portal screens rather than leaking confidential marks, fee ledgers, or internal counselor notes over unauthenticated channels.
- **Preference Enforcement**: `isPurposeEnabledInPreferences` honors per-user opt-outs for optional alerts while preserving safety-critical `EMERGENCY` broadcasts.
