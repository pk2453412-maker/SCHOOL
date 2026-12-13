# Template Versioning & Draft Preservation

## Template Schema Versioning

Each `WebsiteTemplateDefinition` maintains an explicit `key` (`WebsiteTemplateKey`) and numeric `version`, paired with PostgreSQL `WebsiteTemplate` and `WebsiteTemplateVersion` rows storing immutable JSONB version history.

## Zero Silent Customer Overwrites

Updating a platform template version (`templates/template-definitions.ts` or `templates/expanded-templates.ts`):

- **Never** mutates existing school websites automatically.
- Existing customized school themes, headers, footers, navigation trees, and pages retain their stored draft (`Website`, `WebsiteSettings`, `WebsiteTheme`, `WebsitePage`) and active `WebsiteRelease` snapshots.
- Re-applying a template targets only the authorized draft after creating a `WebsiteEditorCheckpoint` recovery snapshot and requires explicit designer confirmation (`overwriteExistingPages` / `preserveCustomText` flags).

## Validation Before Release

Every template revision must pass:

1. `validatePageSections(page.sections)` across all 7 included blueprint pages (`140` total template pages verified cleanly in CI tests).
2. Complete component key and variation checks ensuring no unapproved scripts, unsafe URLs, or missing required fields.
