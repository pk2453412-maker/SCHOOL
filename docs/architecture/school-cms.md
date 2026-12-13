# School Website CMS Architecture (`@arclivo/cms`)

## Overview
Phase 14 introduces one centralized, multi-tenant School Website CMS integrated directly with the Phase 11 dynamic website rendering engine (`@arclivo/website-builder`) and Phase 12 visual builder. Every school manages structured content, media publication consents, and online intake workflows inside one shared portal (`/portal/website/cms/*` and `/website/cms/*`) backed by a single PostgreSQL database and persistent VPS local storage. No per-school route files or isolated website builds are created.

## Design vs. Content Separation
- **Website Builder (`@arclivo/website-builder`)**: Owns visual presentation — themes, typography tokens, headers, footers, page layouts, responsive spacing, and approved component variants.
- **Website CMS (`@arclivo/cms`)**: Owns structured public data collections — school profile overview, leadership/teacher profiles, academic programs, facilities, circulars/notices, calendar events, photo albums, videos, achievements, testimonials, public fee breakdowns, downloads, mandatory disclosures, job openings, and alumni stories.

## Workspace Layout
- `packages/cms/src/types/` — Shared interfaces for approvals, rich text AST, intake records, dashboard metrics, and Phase 17 handoff contracts.
- `packages/cms/src/schemas/` — `.strict()` Zod validation schemas for all CMS modules and public intake forms.
- `packages/cms/src/policies/` — Workflow transitions, separation-of-duties review enforcement, CSV formula escaping (`escapeCsvCell`), allowlisted video URL resolution (`resolveAllowlistedVideoEmbed`), sensitive form field blocking (`assertSafeAdmissionFormFields`), and Phase 17 handoff payload builder (`buildPhase17AdmissionHandoffPayload`).
- `packages/cms/src/rich-text/` — Structured JSON rich-text AST parser, XSS sanitizer (`stripUnsafeHtmlMarkup`), and JSX renderer (`RichTextSafeRenderer`).
- `packages/cms/src/forms/` — Dynamic form validation (`validateDynamicFormFields`), honeypot check, submission rate limiter, tracking token hashing, and idempotency key derivation.
- `packages/cms/src/pages/` — Canonical 26 page types, nested collection routing (`/notices/[slug]`, `/events/[slug]`, `/gallery/[albumSlug]`, `/careers/[jobSlug]`), localized content lookup (`resolveLocalizedCmsValue`), and permission-filtered sidebar descriptors (`SCHOOL_CMS_NAVIGATION_ITEMS`).
- `packages/cms/src/jobs/` — BullMQ worker handlers for `arclivo-cms` queue.
- `packages/cms/src/ui/` — Shared React workspace and public intake components (`@arclivo/cms/ui`).
