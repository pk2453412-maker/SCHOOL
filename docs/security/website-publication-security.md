# Website Publication, Rollback & SEO Security Controls

## Threat Protections
- **Cross-Tenant Publishing Defense**: `runAuthorizedWebsiteTx` requires `website.schoolId === actor.schoolId` for school callers and `WebsiteDesignerAssignment` verification for assigned designers; unassigned designers or cross-school actors receive `403`.
- **Design vs. Publication Separation**: `WEBSITE_DESIGNER` (Platform) and `WEBSITE_MANAGER` (School) are explicitly excluded from `publish`, `approve_publication`, `rollback`, and `unpublish` grants.
- **Approval Integrity**: `WebsitePublicationApproval` stores `validationHash` computed from canonicalized release JSON; any change invalidates approval cleanly before activation.
- **No Revoked Media Restoration**: Both `validateReleaseCandidate` and `evaluateRollbackEligibility` block releases referencing assets with `consentStatus = 'REVOKED'`.
- **Canonical & Open Redirect Safety**: Canonical URLs read only verified domain mappings; redirects block cycles, chains > 3 hops, reserved paths (`/admin`, `/api`, `/portal`), `javascript:` schemes, and protocol-relative open redirects (`//evil.example`).
- **SSRF Guard**: `isSsrfSafeExternalUrl` rejects non-HTTPS targets, `localhost`, `.local`, IPv6 addresses, loopback `127.*`, link-local `169.254.*`, RFC1918 private subnets, and `WEBSITE_EXTERNAL_LINK_CHECK_ENABLED` remains `false` by default.
- **Database Isolation**: All 15 Phase 15 tables enforce PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` scoped by `app.current_school_id`.
