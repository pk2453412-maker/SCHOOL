# Phase 15 — Maintenance, Complaints, Mess, and Inventory Tests

## 1. Automated Verification Executed

1. **Maintenance -> Room Clearance State Guard (Shared Domain)**
   - File: `packages/operations/tests/hostel-workspace.test.ts`
   - Case: `requires completed maintenance before explicit room clearance`
   - Result: **PASS** — Throws on `IN_PROGRESS -> CLEAR_ROOM`; transitions `COMPLETED -> CLEARED` only for `MAINTENANCE` kind.
2. **Menu Approval Before Publication (Shared Domain)**
   - File: `packages/operations/tests/hostel-workspace.test.ts`
   - Case: `requires approval before menu publication`
   - Result: **PASS** — Throws on `SUBMITTED -> PUBLISH`; permits `APPROVED -> PUBLISH` -> `PUBLISHED` for `MENU`.
3. **Shift Handover Snapshot & In-App Notice Queueing (Backend Service)**
   - File: `tests/qa/phase12-hostel-backend.test.ts`
   - Case: `queues in-app notice and captures open record snapshot on shift handover`
   - Result: **PASS** — Fetches open records snapshot and creates `HANDOVER` record while queuing notification.
4. **Attachment Safety & Schema Strictness (Shared Domain)**
   - File: `packages/operations/tests/hostel-workspace.test.ts`
   - Case: `rejects unknown fields and unsafe attachment references`
   - Result: **PASS** — Rejects unconfigured `schoolId` injection and external `https://` URLs in attachments.
5. **Mobile Operations Screen Rendering (Mess, Fees, Maintenance, Inventory, Staff)**
   - File: `apps/mobile/tests/phase12-hostel-workspace.test.tsx`
   - Result: **PASS** — Renders `HostelMessRoute` (`"Expected Meals"`), `HostelFeesRoute` (`"INV-2026-77"`), `HostelMaintenanceRoute` (`"Fix ceiling fan bearing"`), `HostelInventoryRoute` (`"Single Foam Mattress"`), `HostelStaffRoute` (`"Rajendra Verma"`).
6. **Backend Contract Repairs Completed (Verified by Typecheck)**
   - Fixed `HostelOperationsPart1.tsx` to use valid `"EVENING_SNACK"` meal slot, `allergens`, 2-step `APPROVE -> PUBLISH` menu workflow, `POST /workspace/room-update` for room clearance, and `POST /workspace/integrations` (`hostelId`, `itemId`, `warehouseId`, `quantity`, `reason`) for hostel store requisitions.
