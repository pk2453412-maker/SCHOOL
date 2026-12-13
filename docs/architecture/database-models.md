# Database models

This ER diagram reflects `packages/database/prisma/schema.prisma`. Optional
foreign keys are shown as optional relationships. Composite school-scoped
foreign keys are documented after the diagram.

```mermaid
erDiagram
  SCHOOLS ||--o| SCHOOL_PROFILES : profile
  SCHOOLS ||--o{ BRANCHES : contains
  SCHOOLS ||--o{ ACADEMIC_SESSIONS : schedules
  SCHOOLS ||--o{ DOMAINS : resolves
  SCHOOLS ||--o| SCHOOL_SETTINGS : configures
  SCHOOLS ||--o| WEBSITES : publishes
  SCHOOLS ||--o{ SCHOOL_FEATURE_OVERRIDES : configures
  FEATURE_DEFINITIONS ||--o{ SCHOOL_FEATURE_OVERRIDES : defines
  SCHOOLS ||--o{ FILE_ASSETS : owns
  BRANCHES o|--o{ FILE_ASSETS : scopes
  FILE_ASSETS o|--o{ SCHOOL_PROFILES : logo_or_favicon
  SCHOOLS ||--o{ WEBSITE_PAGES : owns
  WEBSITES ||--o{ WEBSITE_PAGES : contains
  FILE_ASSETS o|--o{ WEBSITE_PAGES : seo_image
  WEBSITE_PAGES ||--o{ WEBSITE_REVISIONS : versions
  SCHOOLS ||--o{ WEBSITE_REVISIONS : scopes
  WEBSITES ||--o{ WEBSITE_NAVIGATION : configures
  SCHOOLS ||--o{ WEBSITE_NAVIGATION : scopes
  WEBSITES ||--o| WEBSITE_SETTINGS : configures
  WEBSITES ||--o| WEBSITE_THEMES : styles
  SCHOOLS o|--o{ AUDIT_LOGS : records
  BRANCHES o|--o{ AUDIT_LOGS : scopes
  SCHOOLS o|--o{ NUMBER_SERIES : sequences
  BRANCHES o|--o{ NUMBER_SERIES : sequences
  ACADEMIC_SESSIONS o|--o{ NUMBER_SERIES : sequences
  SCHOOLS o|--o| PROVISIONING_REQUESTS : provisions
```

## Tenant relationships and indexes

- Branch code and academic-session code are unique within a school.
- A partial unique index allows at most one active primary branch and one
  current academic session per school.
- A hostname is globally unique; at most one domain per school is primary.
- Website page slugs are unique per school; a partial unique index allows one
  home page per school.
- Website pages reference their website using `(website_id, school_id)`.
  Revisions reference pages using `(website_page_id, school_id)`.
- Optional branch and file references on tenant rows use composite
  `(id, school_id)` foreign keys.
- Number series use a unique `(school_id, series_key, scope_key)` constraint;
  a separate partial index handles platform-wide series where `school_id` is
  null. `current_value` is advanced atomically with `INSERT ... ON CONFLICT`.

## Flexible configuration columns

JSONB fields are `school_settings.settings`, website header/footer configuration,
website theme colors/fonts, page section content, revision snapshots,
navigation items, audit metadata, and provisioning input. The school settings
and website builder Zod schemas validate supported shapes. Audit metadata
accepts only safe scalar values and rejects sensitive key names. Future write
services must validate revision snapshots and all JSONB inputs before writes.

The schema intentionally does not contain student, employee, billing, or other
future module records.
