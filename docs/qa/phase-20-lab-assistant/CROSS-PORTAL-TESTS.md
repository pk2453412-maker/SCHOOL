# Phase 20 — Cross-Portal Workflows

| Flow ID | Cross-Portal Actors | Workflow | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **X20-01** | Asset Manager / Lab Technician opens repair (`createAssetWorkOrder`) -> Teacher / Inventory views equipment | Damaged/under-maintenance lab microscope moves to `UNDER_MAINTENANCE` and is blocked from assignment until repair completes | `tests/qa/phase20-lab-assistant-backend.test.ts` | **PASS** |
| **X20-02** | Academic Admin configures `SCIENCE_LAB` / `hasPractical` subject -> Timetable Admin schedules periods -> Teachers / Students view rooms | `enrichEntriesWithRequirements()` preserves `requiredRoomType` so invalid standard-room assignments or overlapping lab bookings trigger `HARD` conflicts before publication | `tests/qa/phase20-lab-assistant-backend.test.ts` | **PASS** |
| **X20-03** | Facilities Admin reviews lab inventory on Web (`ClassroomManager`) | Filterable `Laboratories` view distinguishes `SCIENCE_LAB` and `COMPUTER_LAB` rooms with `LAB` badge | `tests/qa/phase20-lab-assistant-web.test.tsx` | **PASS** |
| **X20-04** | Live PostgreSQL multi-role updates across Timetable, Assets & Inventory | Real DB persistence | Unavailable (Docker PostgreSQL & `adb` absent) | **BLOCKED** |
