# Phase 17 Architecture — Guardians & Verified Sibling Relationships

## Independent Guardian Model
- `student_guardians` models independent parent/guardian records per school (`full_name`, `normalized_name`, `phone`, `normalized_phone`, `email`, `preferred_contact_method`, `occupation`), avoiding fixed father/mother assumptions so one guardian can link cleanly to multiple students and each student can have multiple verified guardians (`PARENT`, `FATHER`, `MOTHER`, `LEGAL_GUARDIAN`, `OTHER`).

## Relationship Permissions & Revocation
- `student_guardian_relationships` enforces explicit tenant-scoped `(school_id, student_id, guardian_id)` uniqueness with fine-grained toggles:
  - `is_primary_contact`
  - `is_emergency_contact`
  - `is_authorized_pickup`
  - `can_access_academics`
  - `can_access_attendance`
  - `can_access_fees`
  - `can_receive_notifications`
  - `status`: `ACTIVE | RESTRICTED | REVOKED`
- Revoking a relationship immediately records `revoked_at` / `revocation_reason`, logs an audit event, and suspends `guardian_account_links` if no active child relationships remain for that guardian.

## Explicit Sibling Linkage
- `student_sibling_links` stores canonical ordered pairs `(student_a_id, student_b_id)` verified by staff or a shared non-revoked guardian (`shared_guardian_id`). Siblings are **never** inferred automatically from matching surnames.
