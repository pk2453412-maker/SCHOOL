# Phase 12 Permission, Data Privacy & Security Matrix

## 1. Multi-Tenant & Assignment Scoping
- Every API handler resolves actor identity via `getVerifiedSchoolActorWithSession()` and enters `runOperationsTransaction()` inside tenant RLS context (`school_id` + `branch_id`).
- `assertHostelAccess()` validates assigned `hostelId`, optional `buildingId`, optional `floorId`, and active `HostelStaffAssignment` before allowing reads or writes.
- PostgreSQL RLS policies and composite foreign keys (`school_id`) in `20270503000100_hostel_warden_workspace/migration.sql` enforce tenant boundaries at the database layer.

## 2. Permission Mapping
| Capability | Required Permission Key | Restricted Behavior When Absent |
|---|---|---|
| View Hostel Directory & Rooms | `hostel.view` | Tab/route hidden & API throws `403 FORBIDDEN` |
| Create/Edit Buildings, Floors, Rooms, Beds | `hostel.manage_rooms` | Create/edit/archive actions suppressed; bed grid becomes read-only |
| Allocate & Check-in / Final Checkout | `hostel.allocate` / `hostel.manage_residents` | Wizard & check-in/out actions hidden and blocked |
| Transfer Room / Bed | `hostel.transfer` / `hostel.assign_beds` | Transfer screen hidden & rejected server-side |
| Record / Lock Session Attendance | `hostel.mark_attendance` | Selector disabled; view-only sessions cannot submit |
| Approve / Revise Hostel Leave | `hostel.approve_leave` | Approve/Reject buttons hidden; requires prior parent consent |
| Issue / Release / Return Outpass | `hostel.issue_outpass` | Pass issuance/release blocked |
| Guardian Consent Decision | `hostel.authorize_leave` (`LINKED` scope) | Strictly restricted to linked verified guardians; checks time expiry & stale edit revision |
| Manage Visitors | `hostel.manage_visitors` | Registration/check-in/out blocked; room numbers never exposed to visitors/front desk |
| View Student Fees (Read-Only) | `hostel.view_fees` | Fee tab hidden; zero direct payment modification or fee waivers granted |
| Restricted Welfare & Medical Records | `hostel.manage_sensitive` | Confidential medical/welfare records filtered out on client & server (`403`) |
| Independent Complaint Escalation | `concernsAssignedWarden = true` | Prevents assigned warden from resolving/closing own complaint (`INDEPENDENT_REVIEW_REQUIRED`) |
| Assignment Administration | `hostel.manage_assignments` | `delegable: false`, `risk: HIGH` |

## 3. Safeguarding & Data Privacy Guards
- **Opaque QR Payloads**: Student attendance QR codes (`STUDENT:<qrReferenceCode>`), digital outpasses (`GATEPASS:<passNumber>`), and visitor passes (`VISITOR:<id>`) never store PII inside the code.
- **Handover Verification Guard (`validateGuardianHandover`)**: Phone-number matching alone (`PHONE_ONLY`) is rejected; requires verified guardian identity, PIN, OTP, QR, or school confirmation before physical departure.
- **Lock-Screen Sanitization (`sanitizeHostelLockScreenNotification`)**: Categories `WELFARE`, `DISCIPLINE`, and `MEDICAL` replace sensitive body text with neutral operational prompts so student health/disciplinary data never appears on lock screens.
- **Stale Parent Consent Invalidation**: Material edits (`reviseHostelLeaveRequest` changing departure/return/destination) clear `guardianAuthorizedAt = null` and reset status to `PENDING`.
- **CSV Formula Neutralization (`sanitizeCsvCell`)**: Cells starting with `=`, `+`, `-`, `@` are prefixed with `'` before CSV export.
- **Offline Security Boundaries (`validateHostelDraft`, `mobile-core.service.ts`)**: Leave approvals, outpass issuance, guardian handovers, confidential records, and file attachments are blocked from offline queuing and rejected if submitted offline.
