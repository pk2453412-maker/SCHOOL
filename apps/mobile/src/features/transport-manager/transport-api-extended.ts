import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import type { TransportUploadedAsset } from "./TransportUploadAndPreview";

export async function uploadTransportAsset(input: {
  bucket: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
  branchId?: string | null;
}): Promise<TransportUploadedAsset> {
  const res = await mobileApi.post<{ asset: TransportUploadedAsset }>(
    MOBILE_ENDPOINTS.transportFiles,
    input,
  );
  return res.asset;
}

export async function createVehicleExtendedApi(payload: Record<string, unknown>) {
  return mobileApi.post(MOBILE_ENDPOINTS.transportVehicles, payload);
}

export async function updateVehicleExtendedApi(vehicleId: string, payload: Record<string, unknown>) {
  return mobileApi.patch(MOBILE_ENDPOINTS.transportVehicleById(vehicleId), payload);
}

export async function uploadVehicleDocumentExtendedApi(payload: Record<string, unknown>) {
  return mobileApi.post(MOBILE_ENDPOINTS.transportVehicleDocuments, payload);
}

export async function fetchVehicleDocumentsWithExpiryApi(vehicleId?: string) {
  const q = vehicleId ? `?withExpiry=true&vehicleId=${encodeURIComponent(vehicleId)}` : "?withExpiry=true";
  return mobileApi.get<{ documents: unknown[] }>(`${MOBILE_ENDPOINTS.transportVehicleDocuments}${q}`);
}

export async function fetchTransportStopsApi() {
  return mobileApi.get<{ stops: unknown[] }>(MOBILE_ENDPOINTS.transportStops);
}

export async function createTransportStopApi(payload: Record<string, unknown>) {
  return mobileApi.post(MOBILE_ENDPOINTS.transportStops, payload);
}

export async function reorderRouteStopsApi(routeId: string, payload: Record<string, unknown>) {
  return mobileApi.patch(MOBILE_ENDPOINTS.transportRouteStops(routeId), payload);
}

export async function manageAllocationLifecycleApi(allocationId: string, payload: Record<string, unknown>) {
  return mobileApi.patch(MOBILE_ENDPOINTS.transportAllocationById(allocationId), payload);
}

export async function fetchPreTripChecklistApi(tripId: string) {
  return mobileApi.get<{ checklist: unknown | null }>(MOBILE_ENDPOINTS.transportTripChecklist(tripId));
}

export async function submitPreTripChecklistApi(tripId: string, payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-chk");
  return mobileApi.post(
    MOBILE_ENDPOINTS.transportTripChecklist(tripId),
    { ...payload, tripId, idempotencyKey },
    { idempotencyKey },
  );
}

export async function createExtendedTripApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-trip");
  return mobileApi.post(MOBILE_ENDPOINTS.transportTrips, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function recordExtendedPassengerApi(tripId: string, payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-pax");
  return mobileApi.post(
    MOBILE_ENDPOINTS.transportTripPassengers(tripId),
    { ...payload, idempotencyKey },
    { idempotencyKey },
  );
}

export async function reportTripDelayApi(tripId: string, payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-dly");
  return mobileApi.post(
    MOBILE_ENDPOINTS.transportTripDelay(tripId),
    { ...payload, idempotencyKey },
    { idempotencyKey },
  );
}

export async function fetchTripReconciliationApi(tripId: string) {
  return mobileApi.get<{
    trip: unknown;
    checklistCleared: boolean;
    expectedPassengers: unknown[];
    events: unknown[];
    summary: unknown;
  }>(MOBILE_ENDPOINTS.transportTripReconciliation(tripId));
}

export async function completeTripWithReconciliationApi(
  tripId: string,
  payload: { finalClearanceConfirmed: true; remarks?: string },
) {
  const idempotencyKey = createIdempotencyKey("trn-rec");
  return mobileApi.post(
    MOBILE_ENDPOINTS.transportTripReconciliation(tripId),
    { ...payload, idempotencyKey },
    { idempotencyKey },
  );
}

export async function updateTripStopProgressApi(
  tripId: string,
  payload: { routeStopId: string; status: string; note?: string },
) {
  return mobileApi.patch(MOBILE_ENDPOINTS.transportTripStopProgress(tripId), payload);
}

export async function fetchFuelLogsApi(vehicleId?: string) {
  const q = vehicleId ? `?vehicleId=${encodeURIComponent(vehicleId)}` : "";
  return mobileApi.get<{ fuelLogs: unknown[] }>(`${MOBILE_ENDPOINTS.transportFuelLogs}${q}`);
}

export async function createFuelLogApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-fuel");
  return mobileApi.post(MOBILE_ENDPOINTS.transportFuelLogs, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function fetchMaintenanceRecordsApi(vehicleId?: string) {
  const q = vehicleId ? `?vehicleId=${encodeURIComponent(vehicleId)}` : "";
  return mobileApi.get<{ maintenanceRecords: unknown[] }>(`${MOBILE_ENDPOINTS.transportMaintenance}${q}`);
}

export async function createMaintenanceRecordApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-mnt");
  return mobileApi.post(MOBILE_ENDPOINTS.transportMaintenance, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function updateMaintenanceLifecycleApi(recordId: string, payload: Record<string, unknown>) {
  return mobileApi.patch(MOBILE_ENDPOINTS.transportMaintenanceById(recordId), payload);
}

export async function fetchTransportExpensesApi() {
  return mobileApi.get<{ expenses: unknown[] }>(MOBILE_ENDPOINTS.transportExpenses);
}

export async function createTransportExpenseExtendedApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-exp");
  return mobileApi.post(MOBILE_ENDPOINTS.transportExpenses, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function fetchTransportFeesApi() {
  return mobileApi.get<{ fees: unknown }>(MOBILE_ENDPOINTS.transportFees);
}

export async function fetchTransportStaffApi() {
  return mobileApi.get<{ staff: unknown[]; substitutions: unknown[] }>(MOBILE_ENDPOINTS.transportStaff);
}

export async function upsertStaffVerificationApi(payload: Record<string, unknown>) {
  return mobileApi.post(MOBILE_ENDPOINTS.transportStaff, payload);
}

export async function createSubstitutionApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-sub");
  return mobileApi.post(MOBILE_ENDPOINTS.transportSubstitutions, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function fetchEmergencyAlertsApi() {
  return mobileApi.get<{ alerts: unknown[] }>(MOBILE_ENDPOINTS.transportEmergencies);
}

export async function createEmergencyAlertApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-emg");
  return mobileApi.post(MOBILE_ENDPOINTS.transportEmergencies, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function updateEmergencyAlertApi(alertId: string, payload: Record<string, unknown>) {
  return mobileApi.patch(MOBILE_ENDPOINTS.transportEmergencyById(alertId), payload);
}

export async function fetchIncidentReportsApi() {
  return mobileApi.get<{ incidents: unknown[] }>(MOBILE_ENDPOINTS.transportIncidents);
}

export async function createIncidentReportApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-inc");
  return mobileApi.post(MOBILE_ENDPOINTS.transportIncidents, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function updateIncidentReportApi(incidentId: string, payload: Record<string, unknown>) {
  return mobileApi.patch(MOBILE_ENDPOINTS.transportIncidentById(incidentId), payload);
}

export async function fetchTransportComplaintsApi() {
  return mobileApi.get<{ complaints: unknown[] }>(MOBILE_ENDPOINTS.transportComplaints);
}

export async function createTransportComplaintApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-cmp");
  return mobileApi.post(MOBILE_ENDPOINTS.transportComplaints, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function updateTransportComplaintApi(complaintId: string, payload: Record<string, unknown>) {
  return mobileApi.patch(MOBILE_ENDPOINTS.transportComplaintById(complaintId), payload);
}

export async function fetchTransportRequestsApi() {
  return mobileApi.get<{ requests: unknown[] }>(MOBILE_ENDPOINTS.transportRequests);
}

export async function createTransportRequestApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-req");
  return mobileApi.post(MOBILE_ENDPOINTS.transportRequests, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function reviewTransportRequestApi(requestId: string, payload: Record<string, unknown>) {
  return mobileApi.patch(MOBILE_ENDPOINTS.transportRequestById(requestId), payload);
}

export async function fetchTransportCommunicationsApi() {
  return mobileApi.get<{ communications: unknown[] }>(MOBILE_ENDPOINTS.transportCommunication);
}

export async function sendTransportCommunicationApi(payload: Record<string, unknown>) {
  const idempotencyKey = (payload.idempotencyKey as string | undefined) ?? createIdempotencyKey("trn-msg");
  return mobileApi.post(MOBILE_ENDPOINTS.transportCommunication, { ...payload, idempotencyKey }, { idempotencyKey });
}

export async function fetchTransportReportsApi(params?: { branchId?: string; dateFrom?: string; dateTo?: string }) {
  const sp = new URLSearchParams();
  if (params?.branchId) sp.set("branchId", params.branchId);
  if (params?.dateFrom) sp.set("dateFrom", params.dateFrom);
  if (params?.dateTo) sp.set("dateTo", params.dateTo);
  const qs = sp.toString();
  return mobileApi.get<{ report: unknown }>(`${MOBILE_ENDPOINTS.transportReports}${qs ? `?${qs}` : ""}`);
}
