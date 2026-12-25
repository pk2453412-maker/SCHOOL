# Phase 19 — Emergency & Medical Escalation Workflow Tests

**Existing Scope Audited:**
1. **Student & Staff Emergency Contacts (`StudentEmergencyContact`, `EmployeeEmergencyContact`):**
   - Verified student emergency contacts render cleanly under guardian authorization (`guardians.view`) in both Web `StudentProfile.tsx` and Android `/(leadership)/students/[id].tsx`, while `EmployeeEmergencyContact` is masked unless `employees.view_sensitive` is granted (`P19-BUG-01` fixed).
2. **Hostel Emergency Center (`HostelWorkspaceRecord` kind `EMERGENCY`, `hostel.manage_residents`):**
   - `HostelWardenWorkspace.tsx` (`Web`) and `HostelOperationsPart2.tsx` (`Mobile`) trigger explicit in-app escalation (`queueHostelInAppNotice` -> administrators, `severity: "CRITICAL"`, no external SMS/ambulance dispatch in QA) and track `SUBMITTED -> ACKNOWLEDGED -> RESOLVED` cleanly (`HostelWardenWorkspace.test.tsx`: 5/5 PASS; `tests/phase12-e2e-workflows.test.tsx`: 5/5 PASS).
3. **Transport Medical Emergency Alerts (`TransportEmergencyAlert` category `MEDICAL_EMERGENCY`):**
   - Modeled under `packages/operations/src/transport/phase10-workflows.ts` and driver emergency routes; verified in prior Transport phases (`tests/phase11-e2e-workflows.test.tsx`: 45/45 PASS).
4. **School-Wide Emergency Communication (`school.communication.send_emergency`):**
   - Permission `CRITICAL` severity restricted to `SCHOOL_OWNER`, `SCHOOL_ADMIN`, and `PRINCIPAL` in `packages/permissions/src/registry/role-registry.ts`.

**Untested Live Dispatch:** Live PostgreSQL & push-notification delivery against real mobile devices: **BLOCKED** (Docker DB & `adb` absent). Overall automated emergency workflow checks: **PASS** (within mocked test harness; live runtime **BLOCKED**).
