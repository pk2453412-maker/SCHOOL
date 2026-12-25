import React, { useMemo, useState } from "react";
import { Linking, Pressable, Share, View } from "react-native";
import { router } from "expo-router";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  calculateDriverFuelTotal,
  classifyDriverOfflineQueueState,
  computeDriverPersonalStats,
  driverCommunicationTemplates,
} from "@arclivo/operations/transport";
import { mobileApi } from "@/api/session-client";
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  ListSkeleton,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { AppText, Badge, Button, Card } from "./DriverUiAdapters";
import {
  TransportUploadAndPreview,
  type TransportUploadedAsset,
} from "@/features/transport-manager/TransportUploadAndPreview";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { DriverShell } from "./DriverShell";
import {
  dispatchDriverActionWithOfflineFallback,
  hasActiveDriverTrip,
  useDriverAttendanceMutation,
  useDriverCommunicationMutation,
  useDriverDutyChangeMutation,
  useDriverOdometerMutation,
  useDriverProfileQuery,
  useDriverRenewalMutation,
  useDriverWorkspaceQuery,
  useMarkDriverNotificationsReadMutation,
  useUpdateDriverProfileMutation,
} from "./driver-api";
import { useDriverStrings } from "./driver-locale";
import { isDriverTripLocationActive } from "./driver-location-state";

const uploadDriverFileHandler = async (input: {
  bucket: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
}): Promise<TransportUploadedAsset> => {
  const res = await mobileApi.post<{ asset: TransportUploadedAsset }>(
    MOBILE_ENDPOINTS.driverFiles,
    input,
  );
  return res.asset;
};

export function DriverAttendanceScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const attendanceMut = useDriverAttendanceMutation();
  const [corrStatus, setCorrStatus] = useState("PRESENT");
  const [corrReason, setCorrReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load attendance"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const today = data.todayAttendance;
  const summary = data.attendanceSummary;

  const punch = async (action: "CHECK_IN" | "CHECK_OUT") => {
    setMsg(null);
    try {
      await attendanceMut.mutateAsync({ action });
      setMsg(action === "CHECK_IN" ? "Checked in for duty." : "Checked out of duty.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not record attendance punch.");
    }
  };

  const submitCorrection = async () => {
    if (!today?.id || corrReason.trim().length < 4) {
      setMsg("Provide a valid correction reason (4+ characters) when an attendance record exists.");
      return;
    }
    setMsg(null);
    try {
      await attendanceMut.mutateAsync({
        action: "CORRECTION_REQUEST",
        attendanceRecordId: today.id,
        attendanceDate: new Date(today.attendanceDate).toISOString().slice(0, 10),
        requestedStatus: corrStatus,
        reason: corrReason.trim(),
      });
      setMsg("Attendance correction request submitted to HR.");
      setCorrReason("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to submit correction.");
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.attendance} showBack data={data}>
      {msg ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.accent}>
            {msg}
          </AppText>
        </Card>
      ) : null}
      <Card variant="elevated">
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: spacing.xs,
          }}
        >
          <AppText variant="titleMedium" weight="700">
            Today's Duty Attendance
          </AppText>
          <Badge
            label={today?.status ?? "NOT_MARKED"}
            tone={today?.firstCheckInAt ? "success" : "warning"}
          />
        </View>
        <AppText
          variant="bodySmall"
          color={colors.textSecondary}
          style={{ marginBottom: spacing.sm }}
        >
          Check-in:{" "}
          {today?.firstCheckInAt
            ? new Date(today.firstCheckInAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "—"}{" "}
          • Check-out:{" "}
          {today?.lastCheckOutAt
            ? new Date(today.lastCheckOutAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "—"}
        </AppText>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              label="Check In"
              size="lg"
              variant="primary"
              loading={attendanceMut.isPending}
              disabled={Boolean(today?.firstCheckInAt)}
              onPress={() => void punch("CHECK_IN")}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label="Check Out"
              size="lg"
              variant="secondary"
              loading={attendanceMut.isPending}
              disabled={!today?.firstCheckInAt || Boolean(today?.lastCheckOutAt)}
              onPress={() => void punch("CHECK_OUT")}
            />
          </View>
        </View>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Monthly Summary (30 Days)
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Present: {summary?.presentDays ?? 0} • Late: {summary?.lateDays ?? 0} • Absent:{" "}
          {summary?.absentDays ?? 0} • Recorded: {summary?.totalRecorded ?? 0}
        </AppText>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Request Attendance Correction
        </AppText>
        <TextInputField label="Requested Status" value={corrStatus} onChangeText={setCorrStatus} />
        <TextInputField
          label="Reason"
          value={corrReason}
          onChangeText={setCorrReason}
          placeholder="Explain attendance timing correction..."
        />
        <View style={{ marginTop: spacing.xs }}>
          <Button
            label="Submit Correction"
            size="md"
            variant="outline"
            disabled={!today?.id}
            onPress={() => void submitCorrection()}
          />
        </View>
      </Card>
    </DriverShell>
  );
}

export function DriverVehicleScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load vehicle"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const vehicle = data.vehicles[0] ?? null;
  const route = data.routes[0] ?? null;

  return (
    <DriverShell activeTab="more" title={strings.more.myVehicle} showBack data={data}>
      {!vehicle ? (
        <EmptyState
          title="No vehicle assigned"
          description="Assigned vehicle details appear when dispatch schedules your route."
        />
      ) : (
        <>
          <Card variant="elevated">
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <AppText variant="headlineMedium" weight="700">
                {vehicle.vehicleNo}
              </AppText>
              <Badge
                label={vehicle.status}
                tone={
                  vehicle.status === "ASSIGNED" || vehicle.status === "ON_TRIP"
                    ? "success"
                    : "warning"
                }
              />
            </View>
            <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginTop: 4 }}>
              Reg: {vehicle.registrationNo} • {vehicle.manufacturer ?? ""} {vehicle.model ?? ""} •{" "}
              {vehicle.fuelType}
            </AppText>
            <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginTop: 2 }}>
              Capacity: {vehicle.passengerCapacity} • Odometer: {vehicle.odometerKm} km • Route:{" "}
              {route?.name ?? "—"}
            </AppText>
          </Card>

          <Card variant="outlined">
            <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
              Maintenance & Service Status ({data.maintenanceRecords?.length ?? 0})
            </AppText>
            {(data.maintenanceRecords?.length ?? 0) === 0 ? (
              <AppText variant="bodySmall" color={colors.textMuted}>
                No active maintenance records on this vehicle.
              </AppText>
            ) : (
              data.maintenanceRecords?.map((m) => (
                <View
                  key={m.id}
                  style={{
                    paddingVertical: 6,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <AppText variant="bodyMedium" weight="600">
                    {m.category.replaceAll("_", " ")} — {m.status}
                  </AppText>
                  <AppText variant="bodySmall" color={colors.textSecondary}>
                    {m.reportedIssue} (Clearance: {m.clearanceStatus})
                  </AppText>
                </View>
              ))
            )}
          </Card>

          <Button
            label="Go to Fuel & Odometer"
            size="lg"
            variant="secondary"
            onPress={() => router.push("/(roles)/driver-fuel" as never)}
          />
          <Button
            label="Report Vehicle Issue"
            size="lg"
            variant="outline"
            onPress={() => router.push("/(roles)/driver-incidents" as never)}
          />
        </>
      )}
    </DriverShell>
  );
}

export function DriverDutyScreen() {
  const { colors, radius, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const dutyMut = useDriverDutyChangeMutation();
  const [reqKind, setReqKind] = useState<"DUTY_CHANGE" | "AVAILABILITY_ISSUE" | "LEAVE">(
    "DUTY_CHANGE",
  );
  const [reason, setReason] = useState("");
  const [leaveCode, setLeaveCode] = useState("CL");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load duty schedule"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const trip = data.trips[0] ?? null;

  const ackDuty = async (tripId: string) => {
    try {
      await dispatchDriverActionWithOfflineFallback(tripId, { kind: "DUTY_ACK" });
      setMsg("Duty assignment acknowledged.");
      await refetch();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not acknowledge duty.");
    }
  };

  const submitDutyReq = async () => {
    if (!trip || reason.trim().length < 4) {
      setMsg("Select a trip and enter a clear reason (4+ chars).");
      return;
    }
    try {
      await dutyMut.mutateAsync({
        tripId: trip.id,
        requestKind: reqKind,
        reason: reason.trim(),
        ...(reqKind === "LEAVE" ? { leaveTypeCode: leaveCode, startDate, endDate } : {}),
      });
      setMsg("Request submitted and Transport Manager notified.");
      setReason("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to submit request.");
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.duties} showBack data={data}>
      {msg ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.accent}>
            {msg}
          </AppText>
        </Card>
      ) : null}
      {data.trips.length === 0 ? (
        <EmptyState title="No upcoming duties" description="Scheduled shifts appear here." />
      ) : (
        data.trips.map((t) => {
          const r = data.routes.find((rt) => rt.id === t.routeId);
          return (
            <Card key={t.id} variant="outlined">
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <AppText variant="titleSmall" weight="700">
                  {t.direction} — {r?.name ?? "Route"}
                </AppText>
                <Badge label={t.status} tone="accent" />
              </View>
              <AppText
                variant="bodySmall"
                color={colors.textSecondary}
                style={{ marginVertical: 4 }}
              >
                {new Date(t.scheduledDepartAt).toLocaleString()}
              </AppText>
              <Button
                label="Acknowledge Duty"
                size="sm"
                variant="secondary"
                onPress={() => void ackDuty(t.id)}
              />
            </Card>
          );
        })
      )}

      {trip ? (
        <Card variant="elevated">
          <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
            Leave / Duty Change Request
          </AppText>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: spacing.xs,
              marginBottom: spacing.xs,
            }}
          >
            {(["DUTY_CHANGE", "AVAILABILITY_ISSUE", "LEAVE"] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => setReqKind(k)}
                style={{
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 6,
                  borderRadius: radius.pill,
                  backgroundColor: reqKind === k ? colors.accent : colors.surfaceMuted,
                }}
              >
                <AppText
                  variant="labelSmall"
                  color={reqKind === k ? "#FFFFFF" : colors.textPrimary}
                >
                  {k.replaceAll("_", " ")}
                </AppText>
              </Pressable>
            ))}
          </View>
          {reqKind === "LEAVE" ? (
            <View style={{ gap: spacing.xs }}>
              <TextInputField
                label="Leave Type Code"
                value={leaveCode}
                onChangeText={setLeaveCode}
              />
              <TextInputField
                label="Start Date (YYYY-MM-DD)"
                value={startDate}
                onChangeText={setStartDate}
              />
              <TextInputField
                label="End Date (YYYY-MM-DD)"
                value={endDate}
                onChangeText={setEndDate}
              />
            </View>
          ) : null}
          <TextInputField
            label="Reason"
            value={reason}
            onChangeText={setReason}
            placeholder="Explain shift unavailability or leave..."
          />
          <View style={{ marginTop: spacing.xs }}>
            <Button
              label={strings.common.submit}
              size="lg"
              variant="primary"
              loading={dutyMut.isPending}
              onPress={() => void submitDutyReq()}
            />
          </View>
        </Card>
      ) : null}
    </DriverShell>
  );
}

export function DriverFuelExpensesScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const odoMut = useDriverOdometerMutation();

  const [station, setStation] = useState("");
  const [litres, setLitres] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [odometer, setOdometer] = useState("");
  const [fullTank, setFullTank] = useState(true);
  const [receiptAssetId, setReceiptAssetId] = useState<string | null>(null);
  const [receiptName, setReceiptName] = useState<string | null>(null);

  const [expVendor, setExpVendor] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expReason, setExpReason] = useState("");

  const [odoCorrection, setOdoCorrection] = useState(false);
  const [odoCorrReason, setOdoCorrReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load fuel & expenses"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const trip = data.trips[0] ?? null;
  const vehicle = data.vehicles[0] ?? null;

  let calcPreview: ReturnType<typeof calculateDriverFuelTotal> | null = null;
  const parsedLitres = Number.parseFloat(litres);
  const parsedPrice = Number.parseFloat(unitPrice);
  if (
    Number.isFinite(parsedLitres) &&
    parsedLitres > 0 &&
    Number.isFinite(parsedPrice) &&
    parsedPrice > 0
  ) {
    calcPreview = calculateDriverFuelTotal({
      quantityLitres: parsedLitres,
      pricePerUnit: parsedPrice,
      previousOdometerKm: vehicle?.odometerKm ?? null,
      currentOdometerKm: odometer ? Number.parseInt(odometer, 10) : null,
      isFullTank: fullTank,
    });
  }

  const submitFuel = async () => {
    if (!trip || !vehicle || !calcPreview || station.trim().length < 2) {
      setMsg(
        "Enter valid fuel station, positive quantity, price, and odometer for an assigned trip.",
      );
      return;
    }
    try {
      await dispatchDriverActionWithOfflineFallback(trip.id, {
        kind: "FUEL",
        stopped: true,
        vendor: station.trim(),
        fullTank,
        litres: Number(parsedLitres.toFixed(2)),
        amountMinor: calcPreview.totalAmountMinor,
        odometer: Number.parseInt(odometer || String(vehicle.odometerKm), 10),
        operationId: createIdempotencyKey("fuel").slice(0, 48),
      });
      setMsg("Fuel log submitted (awaiting manager & accounts verification).");
      setStation("");
      setLitres("");
      setUnitPrice("");
      await refetch();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Fuel submission failed.");
    }
  };

  const submitOdometer = async () => {
    if (!vehicle) return;
    const readingKm = Number.parseInt(odometer, 10);
    if (!Number.isFinite(readingKm) || readingKm < 0) {
      setMsg("Enter a valid numeric odometer reading.");
      return;
    }
    try {
      await odoMut.mutateAsync({
        vehicleId: vehicle.id,
        tripId: trip?.id,
        readingKm,
        readingKind: "DAILY_CHECK",
        isCorrection: odoCorrection,
        correctionReason: odoCorrection ? odoCorrReason.trim() : undefined,
        receiptFileAssetId: receiptAssetId ?? undefined,
      });
      setMsg("Odometer reading saved.");
      setOdoCorrReason("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Odometer update rejected.");
    }
  };

  const submitExpense = async () => {
    if (!trip || expVendor.trim().length < 2 || expReason.trim().length < 3) {
      setMsg("Enter vendor, positive amount, and expense reason.");
      return;
    }
    const amtMinor = Math.round(Number.parseFloat(expAmount) * 100);
    if (!Number.isFinite(amtMinor) || amtMinor <= 0) {
      setMsg("Enter a valid positive expense amount.");
      return;
    }
    try {
      await dispatchDriverActionWithOfflineFallback(trip.id, {
        kind: "EXPENSE",
        stopped: true,
        vendor: expVendor.trim(),
        amountMinor: amtMinor,
        reason: expReason.trim(),
        operationId: createIdempotencyKey("exp").slice(0, 48),
      });
      setMsg("Expense submitted for manager approval.");
      setExpVendor("");
      setExpAmount("");
      setExpReason("");
      await refetch();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Expense failed.");
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.fuelOdometer} showBack data={data}>
      {msg ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.accent}>
            {msg}
          </AppText>
        </Card>
      ) : null}

      <Card variant="elevated">
        <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
          Record Fuel Entry
        </AppText>
        <TextInputField
          label="Fuel Station"
          value={station}
          onChangeText={setStation}
          placeholder="IndianOil / HPCL..."
        />
        <TextInputField
          label="Quantity (Litres)"
          keyboardType="decimal-pad"
          value={litres}
          onChangeText={setLitres}
        />
        <TextInputField
          label="Price per Litre (INR)"
          keyboardType="decimal-pad"
          value={unitPrice}
          onChangeText={setUnitPrice}
        />
        <TextInputField
          label={`Current Odometer (Last: ${vehicle?.odometerKm ?? 0} km)`}
          keyboardType="numeric"
          value={odometer}
          onChangeText={setOdometer}
        />

        {calcPreview ? (
          <Card variant="subtle">
            <AppText variant="bodySmall" weight="700">
              Calculated Total: ₹{(calcPreview.totalAmountMinor / 100).toFixed(2)}
            </AppText>
            <AppText variant="bodySmall" color={colors.textSecondary}>
              {calcPreview.incompleteCalculation
                ? "Partial refuel or missing prior reading — efficiency omitted until full-tank cycle."
                : `Distance: ${calcPreview.distanceKm} km • Efficiency: ${calcPreview.efficiencyKmPerLitre} km/L`}
            </AppText>
          </Card>
        ) : null}

        <View style={{ marginVertical: spacing.xs }}>
          <TransportUploadAndPreview
            bucket="fuel-receipts"
            label="Fuel / Odometer Receipt Photo"
            currentFileAssetId={receiptAssetId}
            currentFilename={receiptName}
            uploadFileHandler={uploadDriverFileHandler}
            onUploaded={(asset) => {
              setReceiptAssetId(asset.fileAssetId);
              setReceiptName(asset.originalFilename);
            }}
          />
        </View>

        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <View style={{ flex: 1 }}>
            <Button
              label="Submit Fuel"
              size="lg"
              variant="primary"
              onPress={() => void submitFuel()}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label="Log Odometer"
              size="lg"
              variant="secondary"
              loading={odoMut.isPending}
              onPress={() => void submitOdometer()}
            />
          </View>
        </View>
        <Pressable
          onPress={() => setOdoCorrection(!odoCorrection)}
          style={{ marginTop: spacing.xs }}
        >
          <AppText variant="labelSmall" color={colors.accent}>
            {odoCorrection
              ? "✓ Odometer Meter Replacement Correction"
              : "+ Need to log meter correction?"}
          </AppText>
        </Pressable>
        {odoCorrection ? (
          <TextInputField
            label="Correction Justification"
            value={odoCorrReason}
            onChangeText={setOdoCorrReason}
          />
        ) : null}
      </Card>

      <Card variant="outlined">
        <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
          Submit Operational Expense
        </AppText>
        <TextInputField
          label="Vendor / Toll / Repair Shop"
          value={expVendor}
          onChangeText={setExpVendor}
        />
        <TextInputField
          label="Amount (INR)"
          keyboardType="decimal-pad"
          value={expAmount}
          onChangeText={setExpAmount}
        />
        <TextInputField
          label="Expense Purpose"
          value={expReason}
          onChangeText={setExpReason}
          placeholder="Toll plaza, puncture repair, washing..."
        />
        <View style={{ marginTop: spacing.xs }}>
          <Button
            label="Submit Expense (Pending Approval)"
            size="lg"
            variant="secondary"
            onPress={() => void submitExpense()}
          />
        </View>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Recent Fuel & Expense Entries
        </AppText>
        {data.fuelLogs?.map((f) => (
          <View
            key={f.id}
            style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}
          >
            <AppText variant="bodySmall" weight="700">
              {f.fuelStation} • {f.quantityLitres} L • ₹{(f.totalAmountMinor / 100).toFixed(0)}
            </AppText>
            <AppText variant="labelSmall" color={colors.textMuted}>
              Status: {f.approvalStatus}
            </AppText>
          </View>
        ))}
        {data.expenseEntries?.map((e) => (
          <View
            key={e.id}
            style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}
          >
            <AppText variant="bodySmall" weight="700">
              {e.expenseNumber} ({e.vendorName}) • ₹{(e.amountMinor / 100).toFixed(0)}
            </AppText>
            <AppText variant="labelSmall" color={colors.textMuted}>
              {e.description} • Status: {e.approvalStatus}
            </AppText>
          </View>
        ))}
      </Card>
    </DriverShell>
  );
}

export function DriverEmergencyScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const [sosState, setSosState] = useState<"IDLE" | "SENDING" | "SENT" | "FAILED">("IDLE");
  const [confirmSosOpen, setConfirmSosOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={3} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load SOS center"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const activeTrip =
    data.trips.find((t) => isDriverTripLocationActive(t.status, t.actualDepartAt)) ?? null;

  const triggerSos = async () => {
    setConfirmSosOpen(false);
    if (!activeTrip) {
      setSosState("FAILED");
      setStatusMsg("No assigned trip active — call school emergency phone directly below.");
      return;
    }
    setSosState("SENDING");
    setStatusMsg("Sending SOS alert to dispatch...");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.driverTripOperations(activeTrip.id), {
        kind: "SOS",
        operationId: createIdempotencyKey("sos").slice(0, 48),
      });
      setSosState("SENT");
      setStatusMsg(
        "SOS recorded on server for Transport Manager acknowledgement. If network or help is delayed, call emergency services or school desk directly.",
      );
      await refetch();
    } catch (e) {
      setSosState("FAILED");
      setStatusMsg(
        `SOS delivery NOT confirmed (${e instanceof Error ? e.message : "network error"}). Use direct phone dialer immediately.`,
      );
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.emergencySos} showBack data={data}>
      <ConfirmationDialog
        visible={confirmSosOpen}
        title="Confirm Emergency SOS Alert"
        message="This will alert Transport Dispatch and School Leadership with your latest location. Send now?"
        onCancel={() => setConfirmSosOpen(false)}
        onConfirm={() => void triggerSos()}
      />
      <Card variant="elevated">
        <AppText variant="titleMedium" weight="700" color={colors.error}>
          Emergency SOS Center
        </AppText>
        <AppText
          variant="bodySmall"
          color={colors.textSecondary}
          style={{ marginVertical: spacing.xs }}
        >
          Last GPS:{" "}
          {data.lastTripTelemetry
            ? `${data.lastTripTelemetry.latitude.toFixed(5)}, ${data.lastTripTelemetry.longitude.toFixed(5)} (${new Date(data.lastTripTelemetry.recordedAt).toLocaleTimeString()})`
            : "Location unavailable"}
        </AppText>
        {statusMsg ? (
          <Card variant="subtle">
            <AppText
              variant="bodySmall"
              color={sosState === "FAILED" ? colors.error : colors.accent}
            >
              {statusMsg}
            </AppText>
          </Card>
        ) : null}
        <View style={{ marginTop: spacing.sm }}>
          <Button
            label={sosState === "SENDING" ? "Sending SOS..." : "SEND EMERGENCY SOS ALERT"}
            size="lg"
            variant="danger"
            loading={sosState === "SENDING"}
            onPress={() => setConfirmSosOpen(true)}
          />
        </View>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          School & Transport Emergency Contacts
        </AppText>
        {data.schoolContacts?.map((c, idx) => (
          <View
            key={idx}
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingVertical: 6,
            }}
          >
            <View>
              <AppText variant="bodyMedium" weight="600">
                {c.displayName}
              </AppText>
              <AppText variant="bodySmall" color={colors.textMuted}>
                {c.roleLabel}
              </AppText>
            </View>
            {c.phone ? (
              <Button
                label={strings.common.call}
                size="sm"
                variant="primary"
                onPress={() => void Linking.openURL(`tel:${c.phone}`)}
              />
            ) : null}
          </View>
        ))}
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Recent Emergency Alerts
        </AppText>
        {(data.emergencies?.length ?? 0) === 0 ? (
          <AppText variant="bodySmall" color={colors.textMuted}>
            No emergency alerts recorded.
          </AppText>
        ) : (
          data.emergencies?.map((em) => (
            <View
              key={em.id}
              style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}
            >
              <AppText variant="bodySmall" weight="700">
                {em.title} — {em.status}
              </AppText>
              <AppText variant="labelSmall" color={colors.textMuted}>
                {new Date(em.createdAt).toLocaleString()}
              </AppText>
            </View>
          ))
        )}
      </Card>
    </DriverShell>
  );
}

export function DriverIncidentsScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const [kind, setKind] = useState<"ISSUE" | "BREAKDOWN">("ISSUE");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={3} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load incidents"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const trip = data.trips[0] ?? null;

  const submitReport = async () => {
    if (!trip || reason.trim().length < 3) {
      setMsg("Select an active trip and describe the problem (3+ chars).");
      return;
    }
    try {
      await dispatchDriverActionWithOfflineFallback(trip.id, {
        kind,
        stopped: true,
        reason: reason.trim(),
        operationId: createIdempotencyKey("inc").slice(0, 48),
      });
      setMsg(`${kind === "BREAKDOWN" ? "Breakdown" : "Vehicle issue"} reported to dispatch.`);
      setReason("");
      await refetch();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to report issue.");
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.incidents} showBack data={data}>
      {msg ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.accent}>
            {msg}
          </AppText>
        </Card>
      ) : null}
      <Card variant="elevated">
        <View style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.xs }}>
          <Button
            label="Vehicle Issue"
            size="sm"
            variant={kind === "ISSUE" ? "primary" : "outline"}
            onPress={() => setKind("ISSUE")}
          />
          <Button
            label="Breakdown"
            size="sm"
            variant={kind === "BREAKDOWN" ? "danger" : "outline"}
            onPress={() => setKind("BREAKDOWN")}
          />
        </View>
        <TextInputField
          label="Problem / Breakdown Details"
          value={reason}
          onChangeText={setReason}
          placeholder="Describe mechanical, tyre, door, or safety issue..."
        />
        <View style={{ marginTop: spacing.xs }}>
          <Button
            label="Submit Report to Transport Manager"
            size="lg"
            variant="primary"
            disabled={!trip}
            onPress={() => void submitReport()}
          />
        </View>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Reported Incidents
        </AppText>
        {(data.incidents?.length ?? 0) === 0 ? (
          <AppText variant="bodySmall" color={colors.textMuted}>
            No incidents reported.
          </AppText>
        ) : (
          data.incidents?.map((inc) => (
            <View
              key={inc.id}
              style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}
            >
              <AppText variant="bodySmall" weight="700">
                {inc.incidentNumber} — {inc.status}
              </AppText>
              <AppText variant="labelSmall" color={colors.textMuted}>
                {inc.locationText}
              </AppText>
            </View>
          ))
        )}
      </Card>
    </DriverShell>
  );
}

export function DriverDocumentsScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const renewalMut = useDriverRenewalMutation();
  const [licenceNumber, setLicenceNumber] = useState("");
  const [licenceExpiry, setLicenceExpiry] = useState("");
  const [uploadedId, setUploadedId] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load documents"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const ver = data.driverProfile?.verification;

  const submitRenewal = async () => {
    if (!uploadedId) {
      setMsg("Upload your renewal document photo or PDF first.");
      return;
    }
    try {
      await renewalMut.mutateAsync({
        documentFileAssetId: uploadedId,
        licenceNumber: licenceNumber.trim() || undefined,
        licenceExpiresAt: licenceExpiry.trim() || undefined,
      });
      setMsg("Renewal submitted for Transport Manager verification (status: PENDING).");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to submit document renewal.");
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.documents} showBack data={data}>
      {msg ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.accent}>
            {msg}
          </AppText>
        </Card>
      ) : null}
      <Card variant="elevated">
        <AppText variant="titleMedium" weight="700">
          My Driving & Verification Documents
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginTop: 4 }}>
          Licence: {ver?.licenceNumber ?? "Not recorded"} ({ver?.licenceCategory ?? "—"}) • Expiry:{" "}
          {ver?.licenceExpiresAt ? ver.licenceExpiresAt.slice(0, 10) : "—"}
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          School Verification: {ver?.schoolVerificationStatus ?? "PENDING"} • Medical:{" "}
          {ver?.medicalFitnessStatus ?? "PENDING"} • Training:{" "}
          {ver?.trainingCompleted ? "COMPLETED" : "PENDING"}
        </AppText>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Submit Renewal for Verification
        </AppText>
        <TextInputField
          label="Updated Licence Number"
          value={licenceNumber}
          onChangeText={setLicenceNumber}
        />
        <TextInputField
          label="Expiry Date (YYYY-MM-DD)"
          value={licenceExpiry}
          onChangeText={setLicenceExpiry}
        />
        <View style={{ marginVertical: spacing.xs }}>
          <TransportUploadAndPreview
            bucket="driver-documents"
            label="Upload Licence / Training Document"
            currentFileAssetId={uploadedId}
            currentFilename={uploadedName}
            uploadFileHandler={uploadDriverFileHandler}
            onUploaded={(asset) => {
              setUploadedId(asset.fileAssetId);
              setUploadedName(asset.originalFilename);
            }}
          />
        </View>
        <Button
          label="Submit Renewal (Pending Review)"
          size="lg"
          variant="primary"
          loading={renewalMut.isPending}
          onPress={() => void submitRenewal()}
        />
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Assigned Vehicle Documents ({data.documents.length})
        </AppText>
        {data.documents.map((doc) => (
          <View
            key={doc.id}
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              paddingVertical: 6,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <AppText variant="bodySmall">
              {doc.documentType} ({doc.expiresAt ? doc.expiresAt.slice(0, 10) : "No expiry"})
            </AppText>
            <Badge
              label={doc.verificationStatus}
              tone={doc.verificationStatus === "VERIFIED" ? "success" : "warning"}
            />
          </View>
        ))}
      </Card>
    </DriverShell>
  );
}

export function DriverHistoryScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETED" | "DELAYED" | "CANCELLED">(
    "ALL",
  );

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load history"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const allRows =
    data.historyDetailed ?? data.history.map((h) => ({ ...h, tripNumber: null, delayMinutes: 0 }));
  const rows = statusFilter === "ALL" ? allRows : allRows.filter((r) => r.status === statusFilter);
  const stats = computeDriverPersonalStats(rows);

  const exportCsvSummary = async () => {
    const header = "Trip,Date,Direction,Status,DelayMinutes";
    const lines = rows.map(
      (r) =>
        `${r.tripNumber ?? r.id},${r.tripDate.slice(0, 10)},${r.direction},${r.status},${r.delayMinutes ?? 0}`,
    );
    await Share.share({
      title: "Driver Trip Report",
      message: [header, ...lines].join("\n"),
    });
  };

  return (
    <DriverShell activeTab="more" title={strings.more.history} showBack data={data}>
      <Card variant="elevated">
        <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
          Personal Trip Report
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Total Trips: {stats.totalTrips} • Completed: {stats.completedTrips} • Delayed:{" "}
          {stats.delayedTrips} • Cancelled: {stats.cancelledTrips}
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginTop: 4 }}>
          On-Time Rate:{" "}
          {stats.onTimeRatePercent !== null ? `${stats.onTimeRatePercent}%` : "Insufficient data"} •
          Verified Odometer Distance: {stats.totalValidOdometerKm} km
        </AppText>
        <View style={{ marginTop: spacing.xs }}>
          <Button
            label="Export / Share Report (CSV)"
            size="sm"
            variant="secondary"
            disabled={rows.length === 0}
            onPress={() => void exportCsvSummary()}
          />
        </View>
      </Card>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {(["ALL", "COMPLETED", "DELAYED", "CANCELLED"] as const).map((f) => (
          <Button
            key={f}
            label={f}
            size="sm"
            variant={statusFilter === f ? "primary" : "outline"}
            onPress={() => setStatusFilter(f)}
          />
        ))}
      </View>

      {rows.length === 0 ? (
        <EmptyState title="No historical trips" description="Completed trips will appear here." />
      ) : (
        rows.map((row) => (
          <Card key={row.id} variant="outlined">
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <AppText variant="titleSmall" weight="700">
                {row.tripNumber ?? row.direction} ({row.tripDate.slice(0, 10)})
              </AppText>
              <Badge
                label={row.status}
                tone={
                  row.status === "COMPLETED"
                    ? "success"
                    : row.status === "DELAYED"
                      ? "warning"
                      : "neutral"
                }
              />
            </View>
            <AppText variant="bodySmall" color={colors.textMuted}>
              Depart: {row.actualDepartAt ? new Date(row.actualDepartAt).toLocaleTimeString() : "—"}{" "}
              • Arrive:{" "}
              {row.actualArriveAt ? new Date(row.actualArriveAt).toLocaleTimeString() : "—"}
            </AppText>
          </Card>
        ))
      )}
    </DriverShell>
  );
}

export function DriverCommunicationScreen() {
  const { colors, radius, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const commMut = useDriverCommunicationMutation();
  const [recipientGroup, setRecipientGroup] = useState<string>("TRANSPORT_MANAGER");
  const [templateCode, setTemplateCode] = useState<string>(driverCommunicationTemplates[0]);
  const [customNote, setCustomNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load communication"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const activeTrip =
    data.trips.find((t) => isDriverTripLocationActive(t.status, t.actualDepartAt)) ??
    data.trips[0] ??
    null;

  const send = async () => {
    setMsg(null);
    try {
      const res = (await commMut.mutateAsync({
        recipientGroup,
        templateCode,
        tripId: activeTrip?.id,
        customNote: customNote.trim() || undefined,
        channel: "IN_APP",
      })) as { recipientCount: number };
      setMsg(`Message sent to ${res.recipientCount} authorized recipient(s).`);
      setCustomNote("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not send message.");
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.communication} showBack data={data}>
      {msg ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.accent}>
            {msg}
          </AppText>
        </Card>
      ) : null}
      <Card variant="elevated">
        <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
          Quick Message Templates
        </AppText>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.xs,
            marginBottom: spacing.xs,
          }}
        >
          {(
            [
              "TRANSPORT_MANAGER",
              "CONDUCTOR",
              "ADMINISTRATION",
              "RECEPTIONIST",
              "ASSIGNED_PARENTS",
            ] as const
          ).map((grp) => (
            <Pressable
              key={grp}
              onPress={() => setRecipientGroup(grp)}
              style={{
                paddingHorizontal: spacing.sm,
                paddingVertical: 6,
                borderRadius: radius.pill,
                backgroundColor: recipientGroup === grp ? colors.accent : colors.surfaceMuted,
              }}
            >
              <AppText
                variant="labelSmall"
                color={recipientGroup === grp ? "#FFFFFF" : colors.textPrimary}
              >
                {grp.replaceAll("_", " ")}
              </AppText>
            </Pressable>
          ))}
        </View>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.xs,
            marginBottom: spacing.xs,
          }}
        >
          {driverCommunicationTemplates.map((tpl) => (
            <Pressable
              key={tpl}
              onPress={() => setTemplateCode(tpl)}
              style={{
                paddingHorizontal: spacing.sm,
                paddingVertical: 4,
                borderRadius: radius.md,
                backgroundColor: templateCode === tpl ? colors.accentSoft : colors.surfaceMuted,
                borderWidth: 1,
                borderColor: templateCode === tpl ? colors.accent : colors.border,
              }}
            >
              <AppText variant="labelSmall">{tpl.replaceAll("_", " ")}</AppText>
            </Pressable>
          ))}
        </View>
        <TextInputField
          label="Optional Note"
          value={customNote}
          onChangeText={setCustomNote}
          placeholder="Short operational note..."
        />
        <View style={{ marginTop: spacing.xs }}>
          <Button
            label="Send Template Message"
            size="lg"
            variant="primary"
            loading={commMut.isPending}
            onPress={() => void send()}
          />
        </View>
      </Card>
    </DriverShell>
  );
}

export function DriverNotificationsScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const markReadMut = useMarkDriverNotificationsReadMutation();
  const [unreadOnly, setUnreadOnly] = useState(false);

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load notifications"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const rows = (data.notifications ?? []).filter((n) => !unreadOnly || !n.readAt);
  const hasUnread = (data.notifications ?? []).some((n) => !n.readAt);

  return (
    <DriverShell activeTab="more" title={strings.more.notifications} showBack data={data}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        <Button
          label="All"
          size="sm"
          variant={!unreadOnly ? "primary" : "outline"}
          onPress={() => setUnreadOnly(false)}
        />
        <Button
          label="Unread Only"
          size="sm"
          variant={unreadOnly ? "primary" : "outline"}
          onPress={() => setUnreadOnly(true)}
        />
        {hasUnread ? (
          <Button
            label="Mark All Read"
            size="sm"
            variant="secondary"
            loading={markReadMut.isPending}
            onPress={() => void markReadMut.mutateAsync({ markAll: true })}
          />
        ) : null}
      </View>
      {rows.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="Transport alerts and duty updates will appear here."
        />
      ) : (
        rows.map((n) => (
          <Card key={n.id} variant={n.readAt ? "outlined" : "elevated"}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <AppText variant="titleSmall" weight="700">
                {n.title}
              </AppText>
              <Badge label={n.severity} tone={n.severity === "WARNING" ? "warning" : "neutral"} />
            </View>
            <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginTop: 4 }}>
              {n.body}
            </AppText>
            {!n.readAt ? (
              <View style={{ marginTop: spacing.xs }}>
                <Button
                  label="Mark Read"
                  size="sm"
                  variant="outline"
                  onPress={() => void markReadMut.mutateAsync({ notificationId: n.id })}
                />
              </View>
            ) : null}
          </Card>
        ))
      )}
    </DriverShell>
  );
}

export function DriverMyWorkspaceScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch } = useDriverWorkspaceQuery();
  const { data: profileRes } = useDriverProfileQuery();
  const updateProfileMut = useUpdateDriverProfileMutation();

  const [phoneInput, setPhoneInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [emergencyNoteInput, setEmergencyNoteInput] = useState("");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  if (isLoading)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  if (error || !data)
    return (
      <DriverShell activeTab="more" showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load employee workspace"}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );

  const p = data.driverProfile;
  const ver = profileRes?.verification ?? p?.verification;

  const saveContactUpdates = async () => {
    setProfileMsg(null);
    const payload: {
      personalPhone?: string;
      personalEmail?: string;
      emergencyContactNote?: string;
    } = {};
    if (phoneInput.trim()) payload.personalPhone = phoneInput.trim();
    if (emailInput.trim()) payload.personalEmail = emailInput.trim();
    if (emergencyNoteInput.trim()) payload.emergencyContactNote = emergencyNoteInput.trim();
    if (Object.keys(payload).length === 0) {
      setProfileMsg("Enter a phone, email, or emergency contact note to update.");
      return;
    }
    try {
      await updateProfileMut.mutateAsync(payload);
      setProfileMsg("Profile contact details updated.");
      setPhoneInput("");
      setEmailInput("");
      setEmergencyNoteInput("");
    } catch (e) {
      setProfileMsg(e instanceof Error ? e.message : "Unable to update profile.");
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.myWorkspace} showBack data={data}>
      <Card variant="elevated">
        <AppText variant="titleMedium" weight="700">
          {p?.displayName ?? "Driver"}
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Employee ID: {p?.employeeCode ?? "—"} • {p?.schoolName ?? "School"} (
          {p?.branchName ?? "Branch"})
        </AppText>
        <AppText variant="bodySmall" color={colors.textMuted} style={{ marginTop: 4 }}>
          Phone: {profileRes?.profile?.personalPhone ?? p?.phone ?? "Not recorded"} • Email:{" "}
          {profileRes?.profile?.personalEmail ?? p?.officialEmail ?? "—"}
        </AppText>
        <AppText variant="bodySmall" color={colors.textMuted}>
          Licence: {ver?.licenceNumber ?? "—"} (Expires{" "}
          {ver?.licenceExpiresAt ? ver.licenceExpiresAt.slice(0, 10) : "—"}) • Joining:{" "}
          {p?.joiningDate ?? "—"}
        </AppText>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Update Permitted Contact Info
        </AppText>
        {profileMsg ? (
          <AppText variant="bodySmall" color={colors.accent} style={{ marginBottom: spacing.xs }}>
            {profileMsg}
          </AppText>
        ) : null}
        <TextInputField
          label="Personal Phone"
          keyboardType="phone-pad"
          value={phoneInput}
          onChangeText={setPhoneInput}
          placeholder={profileRes?.profile?.personalPhone ?? "Enter mobile number"}
        />
        <TextInputField
          label="Personal Email"
          keyboardType="email-address"
          value={emailInput}
          onChangeText={setEmailInput}
          placeholder={profileRes?.profile?.personalEmail ?? "driver@example.com"}
        />
        <TextInputField
          label="Emergency Contact Note"
          value={emergencyNoteInput}
          onChangeText={setEmergencyNoteInput}
          placeholder={
            profileRes?.verification?.operationalNotes ?? "Spouse / Alternate emergency number..."
          }
        />
        <View style={{ marginTop: spacing.xs }}>
          <Button
            label={strings.common.save}
            size="md"
            variant="primary"
            loading={updateProfileMut.isPending}
            onPress={() => void saveContactUpdates()}
          />
        </View>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Leave Balances
        </AppText>
        {(data.leaveOverview?.balances.length ?? 0) === 0 ? (
          <AppText variant="bodySmall" color={colors.textMuted}>
            No active leave balances configured.
          </AppText>
        ) : (
          data.leaveOverview?.balances.map((b) => (
            <AppText key={b.id} variant="bodySmall">
              {b.name} ({b.code}): {b.availableDays} days
            </AppText>
          ))
        )}
      </Card>
      <Button
        label="Open Full Employee Workspace"
        size="lg"
        variant="secondary"
        onPress={() => router.push("/(roles)/my-workspace" as never)}
      />
    </DriverShell>
  );
}

export function DriverSettingsScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const { data } = useDriverWorkspaceQuery();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const allOperations = useOfflineQueueStore((s) => s.operations);
  const queued = useMemo(
    () => allOperations.filter((op) => !schoolId || op.schoolId === schoolId),
    [allOperations, schoolId],
  );
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const activeTripRunning = hasActiveDriverTrip(data);

  const handleSafeLogout = async () => {
    if (activeTripRunning) {
      setLogoutError(strings.more.logoutActiveTripBlocked);
      return;
    }
    setSigningOut(true);
    try {
      await performSecureLogout({
        onNavigate: (fallback) => router.replace(fallback as never),
      });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.settings} showBack data={data}>
      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Language
        </AppText>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Button
            label={strings.common.english}
            size="md"
            variant={language === "en" ? "primary" : "outline"}
            onPress={() => setLanguage("en")}
          />
          <Button
            label={strings.common.hindi}
            size="md"
            variant={language === "hi" ? "primary" : "outline"}
            onPress={() => setLanguage("hi")}
          />
        </View>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Appearance
        </AppText>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Button
            label="Light"
            size="md"
            variant={themeMode === "light" ? "primary" : "outline"}
            onPress={() => setThemeMode("light")}
          />
          <Button
            label="Dark"
            size="md"
            variant={themeMode === "dark" ? "primary" : "outline"}
            onPress={() => setThemeMode("dark")}
          />
          <Button
            label="System"
            size="md"
            variant={themeMode === "system" ? "primary" : "outline"}
            onPress={() => setThemeMode("system")}
          />
        </View>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Offline Sync Queue ({queued.length})
        </AppText>
        {queued.length === 0 ? (
          <AppText variant="bodySmall" color={colors.textMuted}>
            All records synchronized.
          </AppText>
        ) : (
          queued.map((op) => {
            const state = classifyDriverOfflineQueueState({
              syncState:
                op.status === "CONFLICT"
                  ? "CONFLICT"
                  : op.status === "REJECTED"
                    ? "FAILED"
                    : "QUEUED",
              isOnline: true,
            });
            return (
              <AppText key={op.localOperationId} variant="bodySmall" color={colors.textSecondary}>
                {op.operationType} — {state}
              </AppText>
            );
          })
        )}
        <View style={{ marginTop: spacing.xs }}>
          <Button
            label={strings.more.offlineQueue}
            size="sm"
            variant="outline"
            onPress={() => router.push("/(roles)/driver-offline-queue" as never)}
          />
        </View>
      </Card>

      {logoutError ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.error}>
            {logoutError}
          </AppText>
        </Card>
      ) : null}

      <Button
        label={strings.more.logout}
        size="lg"
        variant="danger"
        loading={signingOut}
        onPress={() => void handleSafeLogout()}
      />
    </DriverShell>
  );
}
