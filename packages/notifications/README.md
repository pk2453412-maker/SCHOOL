# `@arclivo/notifications`

Provides the centralized school in-app notification category registry, safe internal action-link sanitization, preference/filter Zod schemas, and actionable-source notification derivation helpers.

- **Implemented in Phase 16**: In-app notification inbox categories (`account_security`, `school_admin`, `admissions`, `cms_approvals`, `website_publication`, `billing`, `support`, `platform_announcements`), per-user notification preferences, and deduplicated notification persistence via `school_notifications`.
- **Planned / Deferred**: External email (SMTP), SMS, WhatsApp, and mobile push delivery remain deferred until provider credentials and worker queues are configured.
