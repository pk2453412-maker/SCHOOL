# Workspace resolution

`resolveSchoolWorkspaceContext` resolves the current school, membership, user, role grants, branch scope, academic session, and school branding on the server. Portal pages call it in the server layout. APIs resolve it again from the authenticated request; a school ID, role name, branch ID, session ID, child ID, student ID, or employee ID supplied by a browser never proves access.

`getSelfServiceHome` uses a tenant transaction to match active student, guardian, and employee account links to `userId`, `schoolId`, and `membershipId`. Student enrollment labels are bounded. Guardian children require an active guardian link and active verified relationships; relationship capability flags are returned for presentation. Teacher workspace visibility requires a recognized teacher role plus an active teaching assignment in the selected session.

The role card is navigation, not an authorization token. A portal request must re-resolve its account link and resource scope. School changes call the existing workspace-switch endpoint; branch/session changes call the existing authorized preferences and clear client query data. Role selection returns to workspace discovery and does not mint a separate role session.

Personal student/guardian routes can render when the membership has no staff branch grants. This does not grant staff operations: those continue through branch-scoped permissions. Multiple-school guardian relationships are separate tenant memberships and are not combined into one school response.

Current API: `GET /api/v1/school/self-service`. Current UI: `/portal/self-service`. There is no separate Phase 28 database model; membership and identity tables remain authoritative.
