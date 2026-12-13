# Security Architecture: Visual Website Builder (Phase 12)

The visual builder adheres to strict fail-closed multi-tenant security across database, API, media, and browser preview layers.

## Key Security Controls

1. **Tenant & Designer Assignment Enforcement (`website-builder.service.ts`)**:
   - School users resolve via `getVerifiedSchoolActor()` inside PostgreSQL `withTenantTransaction` RLS context (`website.schoolId === actor.schoolId`). Client-supplied `schoolId` or `websiteId` without ownership fails cleanly with `403` / `404`.
   - Platform website designers without `platform.websites.assign_designer` are validated against active, non-revoked rows in `website_designer_assignments` and restricted solely to their assigned school websites.
2. **PostgreSQL RLS & Composite FKs**:
   - `saved_website_sections`, `website_editor_checkpoints`, and `website_editor_preferences` enforce `FORCE ROW LEVEL SECURITY` scoped by `app.current_school_id`, `app.current_platform_membership_id`, and `app.current_actor_id`.
3. **XSS, Inline HTML & Link Injection Defense**:
   - `InlineTextEditor` persists clean typed/structured strings and strips angle-bracket markup (`sanitizeInlineInput`). Zero `contenteditable` HTML persistence or `dangerouslySetInnerHTML` exists.
   - `SchemaFieldRenderer` (`link`) and `NavigationEditor` enforce `isSafeHref`, rejecting `javascript:`, `vbscript:`, and `data:text/html` URLs. Server Zod validation (`safeHrefSchema`, `safeTextSchema`, `.strict()` component schemas) re-validates every payload.
4. **Media & Saved Section Isolation**:
   - Referenced `mediaAssetId` UUIDs are verified inside transactions (`assertReferencedAssetsOwnedBySchool`) against the target `schoolId`.
   - `createSavedSectionForBuilder` rejects `PLATFORM` scope from school users and strips tenant `mediaReferences` and `imageAssetId`/`portraitAssetId` before saving platform-wide presets.
5. **Isolated Preview Bridge**:
   - `parseVerifiedPreviewBridgeMessage` rejects wildcard origins (`*`), validates exact expected origin, verifies `MessageEvent.source`, validates Zod message shapes, and checks per-session handshake nonces.
6. **Bounded Configuration Limits (`editor-limits.ts`)**:
   - Enforces max sections per page (`50`), max nesting depth (`3`), max repeaters (`24`), max string length (`4000`), max JSON payload (`512 KB`), and request rate limits.
