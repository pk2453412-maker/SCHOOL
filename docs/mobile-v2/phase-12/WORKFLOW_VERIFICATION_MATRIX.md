# Phase 12 End-to-End Workflow Matrix (W01–W50)

All 50 mandatory Phase 12 workflows are mapped to their implementation layer and automated verification coverage (`apps/mobile/tests/phase12-e2e-workflows.test.tsx`, `tests/qa/phase12-hostel-backend.test.ts`, `packages/operations/tests/hostel-phase12.test.ts`).

| ID | Workflow | Implementation Path | Automated Check |
|---|---|---|---|
| W01 | Hostel Warden login | `isRouteAuthorizedForSession("/(roles)/hostel", ...)` | `phase12-hostel-workspace`, `phase12-e2e-workflows` |
| W02 | Hostel dashboard loading | `HostelHomeScreen` + `getHostelWorkspace` | `phase12-hostel-workspace`, `HostelWardenWorkspace.test` |
| W03 | Assigned hostel selection | `HostelShell` + `assertHostelAccess` | `phase12-hostel-backend`, `HostelWardenWorkspace.test` |
| W04 | Building creation | `HostelRoomsHubScreen("buildings")` + `manageHostelFacility("building")` | `phase12-e2e-workflows` |
| W05 | Floor creation | `HostelRoomsHubScreen("floors")` + `manageHostelFacility("floor")` | `phase12-hostel-backend` (`floor-update`) |
| W06 | Room creation | `createHostelRoom` (`roomType`, `facilities`) | `phase12-hostel-backend` (`room-update`) |
| W07 | Bed creation | `manageHostelFacility("bed")` + capacity guard | `phase12-hostel-backend` |
| W08 | Bed availability filtering | `BedStatusBadge` + status filter chips | `phase12-e2e-workflows`, `phase12-responsive` |
| W09 | Student hostel allocation | `HostelAdmissionsScreen("allocate")` + `allocateHostelBed` | `phase12-e2e-workflows` |
| W10 | Duplicate bed allocation prevention | PostgreSQL unique constraints + `validateHostelTransfer` | `hostel-phase12.test`, `phase12-e2e-workflows` |
| W11 | Student hostel check-in | `hostelResidentAction("check-in")` | `phase12-hostel-backend` |
| W12 | Permanent room transfer | `hostelResidentAction("transfer")` | `hostel-phase12.test`, `phase12-e2e-workflows` |
| W13 | Temporary room transfer | `HostelAdmissionsScreen("transfers")` + `isTemporary: true` | `hostel-phase12.test`, `phase12-e2e-workflows` |
| W14 | Hostel student search | `HostelAdmissionsScreen("students")` searchable directory | `phase12-hostel-workspace` |
| W15 | Morning attendance | `HostelAttendanceModuleScreen("daily")` (`MORNING`) | `phase12-e2e-workflows` |
| W16 | Evening attendance | `HostelAttendanceModuleScreen("daily")` (`EVENING`) | `phase12-e2e-workflows` |
| W17 | Night attendance & Roll Call | `HostelAttendanceModuleScreen("night-rollcall")` | `phase12-hostel-workspace`, `hostel-phase12.test` |
| W18 | QR attendance scanning | `HostelScanner` (`expo-camera`) + `/workspace/student-card` | `phase12-hostel-workspace` |
| W19 | Duplicate QR handling | `seenCodes` + `recordedAllocationIds` (`ALREADY_RECORDED`) | `HostelScanner` (`phase12-e2e-workflows`) |
| W20 | Attendance exception review | `HostelAttendanceModuleScreen("exceptions")` | `phase12-hostel-workspace` |
| W21 | Leave application creation | `HostelRequestsModuleScreen` + `/leave-requests` | `phase12-hostel-workspace` |
| W22 | Parent approval workflow | `ParentHostelConsent` + `/self-service/parent/hostel/consent` | `phase12-hostel-permissions`, `phase12-e2e-workflows` |
| W23 | Parent rejection & stale edit invalidation | `reviseHostelLeaveRequest` + `isParentConsentStaleAfterEdit` | `hostel-phase12.test` |
| W24 | Warden leave approval | `approveHostelLeaveRequest` | `phase12-e2e-workflows` |
| W25 | Digital outpass generation | `HostelRequestsModuleScreen` + `/gate-passes` (`GATEPASS:...`) | `phase12-e2e-workflows` |
| W26 | Outpass validity checks | `validateOutpassEligibility` | `hostel-phase12.test` |
| W27 | Student departure confirmation | `gate-passes` `RELEASE` | `phase12-e2e-workflows` |
| W28 | Guardian verification (blocks `PHONE_ONLY`) | `validateGuardianHandover` | `hostel-phase12.test` |
| W29 | Student return confirmation | `gate-passes` `RETURN` | `phase12-e2e-workflows` |
| W30 | Overdue return handling | `HostelAttendanceModuleScreen("exceptions")` + `EXCEPTION` state | `hostel-phase12.test` |
| W31 | Visitor registration | `HostelRequestsModuleScreen("visitors")` (`VISITOR`) | `phase12-hostel-backend` |
| W32 | Visitor checkout | `updateHostelWorkspaceRecord` (`CHECK_OUT`) | `phase12-e2e-workflows` |
| W33 | Mess enrollment | `HostelAdmissionsScreen` + `MESS_ENROLLMENT` | `phase12-e2e-workflows` |
| W34 | Food menu publication | `HostelOperationsPart1("mess")` (`MENU` -> `PUBLISH`) | `phase12-e2e-workflows` |
| W35 | Meal attendance & forecast | `HostelOperationsPart1("mess")` (`MEAL`) + `messSummary` | `hostel-phase12.test`, `phase12-e2e-workflows` |
| W36 | Hostel fee synchronization | `HostelOperationsPart1("fees")` (`integrations.fees` + `FEE_QUERY`) | `phase12-hostel-workspace` |
| W37 | Room inspection submission | `HostelOperationsPart1("inspections")` | `phase12-e2e-workflows` |
| W38 | Housekeeping task assignment | `HostelOperationsPart1("housekeeping")` | `phase12-e2e-workflows` |
| W39 | Maintenance & Room Clearance Gate | `HostelOperationsPart1("maintenance")` + `assertRoomClearanceCompleted` | `hostel-phase12.test` |
| W40 | Inventory item issue & return | `HostelOperationsPart1("inventory")` -> `/api/v1/school/inventory/requests` | `phase12-hostel-workspace` |
| W41 | Complaint registration & escalation | `HostelOperationsPart2("safety")` + `concernsAssignedWarden` | `phase12-hostel-backend` |
| W42 | Discipline incident submission | `HostelOperationsPart2("safety")` (`DISCIPLINE`) | `phase12-e2e-workflows` |
| W43 | Welfare & health referral | `HostelOperationsPart2("safety")` (`WELFARE`, restricted) | `phase12-e2e-workflows` |
| W44 | Emergency alert (honest state, test channel) | `HostelOperationsPart2("safety")` (`SUBMITTED` -> `ACKNOWLEDGED` -> `RESOLVED`) | `phase12-hostel-backend` |
| W45 | Staff duty assignment | `HostelOperationsPart2("staff")` (`DUTY`) | `phase12-e2e-workflows` |
| W46 | Warden shift handover | `HostelOperationsPart2("staff")` (`HANDOVER` + snapshot) | `phase12-hostel-backend` |
| W47 | Permanent hostel checkout | `hostelResidentAction("checkout")` (clears bed, keeps history) | `phase12-hostel-backend` |
| W48 | Hostel report generation & CSV export | `HostelReportsAndAccount("reports")` + `buildHostelReportCsv` | `phase12-e2e-workflows`, `hostel-phase12.test` |
| W49 | Offline draft queue, conflict detection & recovery | `hostel-offline.ts` + `mobile-core.service.ts` (`/api/v1/mobile/sync`) | `phase12-hostel-workspace`, `phase12-hostel-backend` |
| W50 | Language switching, theme switching & logout | `HostelReportsAndAccount("settings")` + `purgeHostelDrafts` | `phase12-hostel-workspace`, `phase12-responsive` |
