import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { isDriverTripLocationActive } from "./driver-location-state";

export interface DriverWorkspaceTrip {
  id: string;
  routeId: string;
  vehicleId: string;
  direction: "PICKUP" | "DROP" | string;
  status: string;
  actualDepartAt?: string | null;
  tripDate: string;
  scheduledDepartAt: string;
}

export interface DriverWorkspaceData {
  trips: DriverWorkspaceTrip[];
  locationSharingEnabled: boolean;
  routes: Array<{ id: string; code: string; name: string; vehicleId: string }>;
  vehicles: Array<{
    id: string;
    vehicleNo: string;
    registrationNo: string;
    status: string;
    passengerCapacity: number;
    odometerKm: number;
    manufacturer: string | null;
    model: string | null;
    fuelType: string;
  }>;
  allocations: Array<{
    id: string;
    studentId: string;
    routeId: string;
    pickupRouteStopId: string | null;
    dropRouteStopId: string | null;
    serviceMode: string;
    effectiveFrom: string;
    effectiveUntil: string | null;
  }>;
  students: Array<{ id: string; preferredDisplayName: string; admissionNumber: string }>;
  events: Array<{
    id: string;
    tripId: string;
    studentId: string;
    routeStopId: string;
    eventType: string;
    occurredAt: string;
  }>;
  documents: Array<{
    id: string;
    vehicleId: string;
    documentType: string;
    expiresAt: string | null;
    verificationStatus: string;
  }>;
  history: Array<{
    id: string;
    tripDate: string;
    direction: string;
    status: string;
    actualDepartAt: string | null;
    actualArriveAt: string | null;
  }>;
  stops: Array<{
    id: string;
    routeId: string;
    stopOrder: number;
    pickupTime: string | null;
    dropTime: string | null;
    stopId: string;
    name: string;
    latitude: number | null;
    longitude: number | null;
  }>;
  // Additive Phase 11 & Phase 15+ fields
  driverProfile?: {
    employeeId: string;
    employeeCode: string;
    displayName: string;
    photoAssetId: string | null;
    phone?: string | null;
    officialEmail?: string | null;
    joiningDate?: string | null;
    employmentType?: string | null;
    schoolName: string;
    schoolCode: string | null;
    schoolLogoAssetId: string | null;
    schoolPrimaryColor?: string | null;
    schoolSecondaryColor?: string | null;
    schoolPhone?: string | null;
    branchName: string | null;
    academicSessionName: string | null;
    verification?: {
      id: string;
      staffRole: string;
      licenceNumber: string | null;
      licenceCategory: string | null;
      licenceExpiresAt: string | null;
      identityVerificationStatus: string;
      schoolVerificationStatus: string;
      medicalFitnessStatus: string;
      medicalExpiresAt: string | null;
      trainingCompleted: boolean;
      dutyScheduleLabel: string | null;
      documentFileAssetId: string | null;
    } | null;
  } | null;
  conductors?: Array<{
    id: string;
    employeeCode: string;
    displayName: string;
    officialEmail: string | null;
  }>;
  todayAttendance?: {
    id: string;
    attendanceDate: string;
    status: string;
    firstCheckInAt: string | null;
    lastCheckOutAt: string | null;
    lateMinutes: number;
    workedMinutes: number;
  } | null;
  attendanceSummary?: {
    presentDays: number;
    lateDays: number;
    absentDays: number;
    totalRecorded: number;
  };
  leaveOverview?: {
    pendingCount: number;
    balances: Array<{ id: string; code: string; name: string; availableDays: number }>;
    requests: Array<{
      id: string;
      startDate: string;
      endDate: string;
      status: string;
      reason: string | null;
    }>;
  };
  tripMetadata?: Array<{
    id: string;
    tripNumber: string | null;
    tripCategory: string;
    delayMinutes: number;
    delayReason: string | null;
    instructions: string | null;
    attendantEmployeeId: string | null;
    actualDepartAt: string | null;
    expectedCompleteAt: string | null;
  }>;
  preTripChecklists?: Array<{
    id: string;
    tripId: string;
    status: string;
    mandatoryPassed: boolean;
    clearedAt: string | null;
    clearanceRemarks: string | null;
  }>;
  stopProgress?: Array<{
    id: string;
    tripId: string;
    routeStopId: string;
    status: string;
    actualArriveAt: string | null;
    actualDepartAt: string | null;
  }>;
  maintenanceRecords?: Array<{
    id: string;
    vehicleId: string;
    category: string;
    reportedIssue: string;
    maintenanceDate: string;
    nextServiceDate: string | null;
    status: string;
    clearanceStatus: string;
  }>;
  fuelLogs?: Array<{
    id: string;
    vehicleId: string;
    fuelDate: string;
    fuelStation: string;
    quantityLitres: number;
    totalAmountMinor: number;
    previousOdometerKm: number | null;
    currentOdometerKm: number | null;
    isFullTank: boolean;
    approvalStatus: string;
    receiptFileAssetId: string | null;
    anomalyFlag: boolean;
  }>;
  expenseEntries?: Array<{
    id: string;
    expenseNumber: string;
    category: string;
    vehicleId: string | null;
    expenseDate: string;
    vendorName: string;
    amountMinor: number;
    approvalStatus: string;
    description: string;
  }>;
  incidents?: Array<{
    id: string;
    incidentNumber: string;
    category: string;
    occurredAt: string;
    vehicleId: string | null;
    tripId: string | null;
    locationText: string;
    status: string;
    resolutionNotes: string | null;
  }>;
  emergencies?: Array<{
    id: string;
    tripId: string | null;
    vehicleId: string | null;
    category: string;
    status: string;
    title: string;
    lastConfirmedLatitude: number | null;
    lastConfirmedLongitude: number | null;
    createdAt: string;
  }>;
  earlyDepartures?: Array<{ studentId: string; releasedAt: string | null }>;
  notifications?: Array<{
    id: string;
    category: string;
    severity: string;
    title: string;
    body: string;
    readAt: string | null;
    createdAt: string;
    actionHref: string | null;
  }>;
  studentExtras?: Array<{
    studentId: string;
    className: string | null;
    sectionName: string | null;
    photoAssetId: string | null;
  }>;
  schoolContacts?: Array<{
    roleLabel: string;
    displayName: string;
    phone: string | null;
  }>;
  lastTripTelemetry?: {
    vehicleId: string;
    latitude: number;
    longitude: number;
    recordedAt: string;
    expiresAt: string;
  } | null;
  historyDetailed?: Array<{
    id: string;
    tripNumber: string | null;
    tripDate: string;
    direction: string;
    status: string;
    delayMinutes: number;
    actualDepartAt: string | null;
    actualArriveAt: string | null;
  }>;
  odometerHistory?: Array<{
    tripId: string;
    kind: string;
    recordedAt: string;
    payload: Record<string, unknown>;
  }>;
  importantAlerts?: Array<{
    code: string;
    severity: "INFO" | "WARNING" | "CRITICAL";
    title: string;
    message: string;
    tripId?: string;
  }>;
}

export function driverWorkspaceQueryKey(schoolId: string | null, epoch: number) {
  return ["driver-workspace", schoolId, epoch] as const;
}

export function useDriverWorkspaceQuery() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery<DriverWorkspaceData>({
    queryKey: driverWorkspaceQueryKey(schoolId, epoch),
    queryFn: () => mobileApi.get<DriverWorkspaceData>(MOBILE_ENDPOINTS.driverWorkspace),
    enabled: Boolean(schoolId),
  });
}

export function hasActiveDriverTrip(data: DriverWorkspaceData | undefined): boolean {
  return Boolean(
    data?.trips.some((trip) => isDriverTripLocationActive(trip.status, trip.actualDepartAt)),
  );
}

export function selectDriverTripAllocations(
  allocations: DriverWorkspaceData["allocations"],
  trip: Pick<DriverWorkspaceTrip, "routeId" | "direction" | "tripDate"> | null | undefined,
) {
  if (!trip) return [];
  const tripDate = trip.tripDate.slice(0, 10);
  return allocations.filter((allocation) => {
    const effectiveFrom = allocation.effectiveFrom.slice(0, 10);
    const effectiveUntil = allocation.effectiveUntil?.slice(0, 10);
    return (
      allocation.routeId === trip.routeId &&
      effectiveFrom <= tripDate &&
      (!effectiveUntil || effectiveUntil >= tripDate) &&
      (allocation.serviceMode === "BOTH" || allocation.serviceMode === trip.direction)
    );
  });
}

export function useDriverTripDelayMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (input: {
      tripId: string;
      delayMinutes: number;
      reason: string;
      note?: string;
      notifyTransportManager?: boolean;
      notifyParents?: boolean;
      resolved?: boolean;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.driverTripDelay(input.tripId), {
        delayMinutes: input.delayMinutes,
        reason: input.reason,
        note: input.note,
        notifyTransportManager: input.notifyTransportManager ?? true,
        notifyParents: input.notifyParents ?? true,
        resolved: input.resolved ?? false,
        idempotencyKey: createIdempotencyKey("drv_delay"),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}

export function useDriverAttendanceMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (
      input:
        | { action: "CHECK_IN" | "CHECK_OUT"; notes?: string }
        | {
            action: "CORRECTION_REQUEST";
            attendanceRecordId: string;
            attendanceDate: string;
            requestedStatus: string;
            reason: string;
          },
    ) =>
      mobileApi.post(
        MOBILE_ENDPOINTS.driverAttendance,
        input.action === "CORRECTION_REQUEST"
          ? input
          : {
              action: input.action,
              sourceEventId: createIdempotencyKey("drv_punch"),
              notes: input.notes,
            },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}

export function useDriverCommunicationMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (input: {
      recipientGroup: string;
      templateCode: string;
      tripId?: string;
      stopId?: string;
      customNote?: string;
      channel?: "IN_APP" | "PUSH" | "WHATSAPP" | "SMS";
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.driverCommunication, {
        ...input,
        idempotencyKey: createIdempotencyKey("drv_comm"),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}

export function useDriverOdometerMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (input: {
      vehicleId: string;
      tripId?: string;
      readingKm: number;
      readingKind: "TRIP_START" | "TRIP_END" | "FUEL_ENTRY" | "VEHICLE_CHANGE" | "DAILY_CHECK";
      isCorrection?: boolean;
      correctionReason?: string;
      receiptFileAssetId?: string;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.driverOdometer, {
        ...input,
        idempotencyKey: createIdempotencyKey("drv_odo"),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}

export function useDriverDutyChangeMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (input: {
      tripId: string;
      requestKind: "LEAVE" | "DUTY_CHANGE" | "AVAILABILITY_ISSUE";
      reason: string;
      preferredReplacementNote?: string;
      leaveTypeCode?: string;
      startDate?: string;
      endDate?: string;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.driverDutyLeaveOrChange(input.tripId), {
        requestKind: input.requestKind,
        reason: input.reason,
        preferredReplacementNote: input.preferredReplacementNote,
        leaveTypeCode: input.leaveTypeCode,
        startDate: input.startDate,
        endDate: input.endDate,
        idempotencyKey: createIdempotencyKey("drv_duty"),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}

export function useDriverRenewalMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (input: {
      documentFileAssetId: string;
      licenceNumber?: string;
      licenceExpiresAt?: string;
      notes?: string;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.driverDocuments, {
        ...input,
        idempotencyKey: createIdempotencyKey("drv_doc"),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}

export async function dispatchDriverActionWithOfflineFallback(
  tripId: string,
  action: Record<string, unknown>,
  options?: { isOnline?: boolean },
): Promise<{ queuedOffline: boolean }> {
  const schoolId = useAuthStore.getState().bootstrap?.school.id ?? null;
  const userId = useAuthStore.getState().bootstrap?.user.id ?? null;
  if (options?.isOnline === false) {
    if (schoolId && userId) {
      useOfflineQueueStore.getState().upsertDraftOperation({
        schoolId,
        userId,
        operationType: "DRIVER_OFFLINE_RECORD",
        resourceId: tripId,
        expectedVersion: 0,
        payload: { tripId, action },
        readyToSync: true,
      });
    }
    return { queuedOffline: true };
  }
  try {
    await mobileApi.post(MOBILE_ENDPOINTS.driverTripOperations(tripId), action);
    return { queuedOffline: false };
  } catch (err) {
    // Only queue offline on transport/connectivity errors, never bypass server validation 4xx rejections.
    const status =
      typeof err === "object" && err !== null && "status" in err
        ? Number((err as { status: unknown }).status)
        : 0;
    if (status === 0 && schoolId && userId) {
      useOfflineQueueStore.getState().upsertDraftOperation({
        schoolId,
        userId,
        operationType: "DRIVER_OFFLINE_RECORD",
        resourceId: tripId,
        expectedVersion: 0,
        payload: { tripId, action },
        readyToSync: true,
      });
      return { queuedOffline: true };
    }
    throw err;
  }
}

export interface DriverTripOperationsData {
  departureCleared: boolean;
  reconciled: boolean;
  records: Array<{
    id: string;
    recordKey: string;
    kind: string;
    recordedAt: string;
    payload: Record<string, unknown>;
  }>;
  guardians: Array<{
    studentId: string;
    relationshipId: string;
    guardianName: string;
    relationship: string;
  }>;
  verifiedRecipients: string[];
}

export function useDriverTripOperationsQuery(tripId: string | null | undefined) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery<DriverTripOperationsData>({
    queryKey: ["driver-trip-ops", schoolId, epoch, tripId],
    queryFn: () =>
      mobileApi.get<DriverTripOperationsData>(MOBILE_ENDPOINTS.driverTripOperations(tripId!)),
    enabled: Boolean(schoolId && tripId),
  });
}

export interface DriverProfileResponse {
  profile: {
    employeeId: string;
    employeeCode: string;
    displayName: string;
    officialEmail: string | null;
    personalEmail: string | null;
    personalPhone: string | null;
    joiningDate: string;
    employmentType: string;
    photoAssetId: string | null;
    schoolName: string;
    schoolCode: string | null;
    branchName: string | null;
    schoolEmergencyPhone: string | null;
  };
  verification: {
    staffRole: string;
    licenceNumber: string | null;
    licenceCategory: string | null;
    licenceExpiresAt: string | null;
    schoolVerificationStatus: string;
    medicalFitnessStatus: string;
    medicalExpiresAt: string | null;
    trainingCompleted: boolean;
    trainingCompletedAt: string | null;
    operationalNotes: string | null;
  } | null;
}

export function useDriverProfileQuery() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery<DriverProfileResponse>({
    queryKey: ["driver-profile", schoolId, epoch],
    queryFn: () => mobileApi.get<DriverProfileResponse>(MOBILE_ENDPOINTS.driverProfile),
    enabled: Boolean(schoolId),
  });
}

export function useUpdateDriverProfileMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (input: {
      personalPhone?: string;
      personalEmail?: string;
      emergencyContactNote?: string;
    }) => mobileApi.patch(MOBILE_ENDPOINTS.driverProfile, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["driver-profile", schoolId, epoch] });
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}

export function useMarkDriverNotificationsReadMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (input: { notificationId?: string; markAll?: boolean }) =>
      mobileApi.post(MOBILE_ENDPOINTS.driverNotificationsRead, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}

export interface DriverLostFoundResponse {
  items: Array<{
    id: string;
    tripId: string;
    recordedAt: string;
    payload: {
      itemName?: string;
      category?: string;
      seatOrArea?: string | null;
      description?: string;
      photoFileAssetId?: string | null;
      status?: string;
    };
  }>;
}

export function useDriverLostFoundQuery(tripId?: string) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery<DriverLostFoundResponse>({
    queryKey: ["driver-lost-found", schoolId, epoch, tripId ?? "all"],
    queryFn: () =>
      mobileApi.get<DriverLostFoundResponse>(
        tripId
          ? `${MOBILE_ENDPOINTS.driverLostFound}?tripId=${encodeURIComponent(tripId)}`
          : MOBILE_ENDPOINTS.driverLostFound,
      ),
    enabled: Boolean(schoolId),
  });
}

export function useReportDriverLostFoundMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (input: {
      tripId: string;
      itemName: string;
      category:
        | "BOOK_STATIONERY"
        | "UNIFORM_BAG"
        | "ELECTRONICS"
        | "ID_CARD_KEYS"
        | "BOTTLE_LUNCHBOX"
        | "OTHER";
      seatOrArea?: string;
      description: string;
      photoFileAssetId?: string | null;
      handedToDesk?: boolean;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.driverLostFound, {
        ...input,
        idempotencyKey: createIdempotencyKey("drv_lf"),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["driver-lost-found", schoolId, epoch] });
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}

export interface DriverSafetyTrainingResponse {
  guidelines: Array<{
    id: string;
    version: string;
    titleEn: string;
    titleHi: string;
  }>;
  verification: {
    trainingCompleted: boolean;
    trainingCompletedAt: string | null;
    medicalFitnessStatus: string;
    medicalExpiresAt: string | null;
    schoolVerificationStatus: string;
  } | null;
  acknowledgements: Array<{
    id: string;
    acknowledgedAt: string;
    metadata: Record<string, unknown> | null;
  }>;
}

export function useDriverSafetyTrainingQuery() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery<DriverSafetyTrainingResponse>({
    queryKey: ["driver-safety-training", schoolId, epoch],
    queryFn: () =>
      mobileApi.get<DriverSafetyTrainingResponse>(MOBILE_ENDPOINTS.driverSafetyTraining),
    enabled: Boolean(schoolId),
  });
}

export function useAcknowledgeDriverSafetyMutation() {
  const qc = useQueryClient();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useMutation({
    mutationFn: (input: {
      guidelineVersion: string;
      acknowledgedRuleIds: string[];
      notes?: string;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.driverSafetyTraining, {
        ...input,
        idempotencyKey: createIdempotencyKey("drv_safety"),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["driver-safety-training", schoolId, epoch] });
      void qc.invalidateQueries({ queryKey: driverWorkspaceQueryKey(schoolId, epoch) });
    },
  });
}
