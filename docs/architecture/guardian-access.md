# Guardian authorization in self-service

Guardian portal operations resolve `guardian_account_links` with the authenticated `user_id`, active `school_id`, current `membership_id`, and `status = ACTIVE`. Child records require an active `student_guardian_relationships` row with `verified_at IS NOT NULL`. Each domain applies its own permission flag: academic results/homework require `can_access_academics`, attendance requires `can_access_attendance`, and fee reads require `can_access_fees`.

The LMS and examinations services revalidate these conditions in their tenant transactions. Guardian requests cannot submit work or impersonate students. Parent screens do not accept a child identifier for current multi-child reads; they display only the server-resolved linked children. Revocation stops subsequent protected requests. Private document and cached-link invalidation flows remain unimplemented because parent document delivery is not exposed yet.

Sharing a surname, phone, email, or admission number never establishes a relationship. Parent screens show only server-resolved linked children; the attendance selector may send a selected child identifier, which is not trusted and is revalidated against the active verified relationship for each request. This document describes application controls and does not claim regulatory compliance; each school must review its safeguarding and retention policies.

# Parent attendance child selection

The parent attendance endpoint may receive a selected `studentId` to return a single child's attendance. This identifier is untrusted input: each request re-resolves the authenticated user's active guardian link and requires an active, verified relationship with `canAccessAttendance = true` for that student. Invalid IDs are rejected, and an unavailable relationship returns `404` without returning attendance. The response includes only minimal identity fields for the attendance-enabled children available to the current guardian link so the selector can be populated; those fields are not an authorization grant.
