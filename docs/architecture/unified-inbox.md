# Unified 3-Panel Multi-Channel Inbox Architecture

- **3-Panel Workspace**: `UnifiedInbox` (`apps/web/src/features/communication/InboxAnnouncementsComponents.tsx`) presents (1) Conversation Queue, (2) Chronological Message Thread + External Composer, and (3) Contact Context Resolution, Assignment, Status Transitions, and Staff Internal Notes.
- **Strict Internal Note Isolation**: `ConversationNote` rows persist exclusively in `comm_conversation_notes` (`is_internal_only: true`), are stripped from student/guardian threads, and `assertExternalDispatchExcludesInternalNotes` throws `SECURITY_VIOLATION` if any internal note attempts external routing.
- **Verified Contact Guard**: Unverified or multi-match endpoints default to `resolutionStatus = "UNRESOLVED"` or `"AMBIGUOUS"`, masking linked student profiles (`evaluateInboxPrivacyExposure`) until authorized staff manually verify and bind the student link.
- **Monotonic Delivery State**: Outbound delivery timestamps & status callbacks follow `resolveMonotonicDeliveryStatus` so delayed webhooks cannot regress `READ` -> `DELIVERED`.
