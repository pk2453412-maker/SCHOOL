import React, { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { RoleWorkspaceShell } from "@/components/workspace/RoleWorkspaceShell";
import {
  ApiQueryErrorState,
  ConfirmationDialog,
  TextInputField,
  AppButton,
  AppText,
  DashboardSkeleton,
  EmptyState,
  ListRow,
  SectionHeader,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { TARGET_12_ROLE_REGISTRY } from "@/features/workspace/role-registry";
import { useAppLocale } from "@/localization/i18n";
import { TransportInteractiveMap } from "@/features/transport-manager/TransportInteractiveMap";
import { DriverLocationControls, stopDriverLocation } from "./DriverLocationSharing";
import { DriverStudentScanner } from "./DriverStudentScanner";
import { DriverTripOperations, useDriverOperations } from "./DriverTripOperations";
import { useAuthStore } from "@/stores/auth.store";
import { isDriverTripLocationActive } from "./driver-location-state";

type Trip = {
  id: string;
  routeId: string;
  vehicleId: string;
  direction: "PICKUP" | "DROP";
  status: string;
  actualDepartAt?: string | null;
  tripDate: string;
  scheduledDepartAt: string;
};
type DriverData = {
  locationSharingEnabled: boolean;
  documents: {
    id: string;
    vehicleId: string;
    documentType: string;
    expiresAt: string | null;
    verificationStatus: string;
  }[];
  history: { id: string; tripDate: string; direction: string; status: string }[];
  trips: Trip[];
  routes: { id: string; code: string; name: string }[];
  vehicles: {
    id: string;
    vehicleNo: string;
    registrationNo: string;
    odometerKm: number;
    manufacturer: string | null;
    model: string | null;
    fuelType: string;
  }[];
  stops: {
    id: string;
    routeId: string;
    stopOrder: number;
    latitude: number | null;
    longitude: number | null;
    name: string;
    pickupTime: string | null;
    dropTime: string | null;
  }[];
  allocations: {
    effectiveFrom: string;
    effectiveUntil: string | null;
    id: string;
    studentId: string;
    routeId: string;
    pickupRouteStopId: string | null;
    dropRouteStopId: string | null;
    serviceMode: string;
  }[];
  students: { id: string; preferredDisplayName: string; admissionNumber: string }[];
  events: { id: string; tripId: string; studentId: string; eventType: string }[];
};

export function DriverWorkspace({
  page,
}: {
  page: "home" | "route" | "trip" | "students" | "more";
}) {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const schoolId = useAuthStore((state) => state.bootstrap?.school.id ?? "");
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [delayReason, setDelayReason] = useState("");
  const [pendingAttendance, setPendingAttendance] = useState<{
    tripId: string;
    studentId: string;
    name?: string;
    stopId: string;
    eventType: "BOARDED" | "PICKUP_ABSENT";
  } | null>(null);
  const { tripId: selectedId } = useLocalSearchParams<{ tripId?: string }>();
  const query = useQuery({
    queryKey: ["driver-workspace", schoolId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<DriverData>("/api/v1/school/transport/driver", { signal }),
  });
  const data = query.data;
  const trip =
    data?.trips.find((row) => row.id === selectedId) ??
    data?.trips.find((row) => isDriverTripLocationActive(row.status, row.actualDepartAt)) ??
    data?.trips[0];
  const operationsQ = useDriverOperations(trip?.id);
  const route = data?.routes.find((row) => row.id === trip?.routeId);
  const vehicle = data?.vehicles.find((row) => row.id === trip?.vehicleId);
  const stops = data?.stops.filter((row) => row.routeId === trip?.routeId) ?? [];
  const allocations =
    data?.allocations.filter(
      (row) =>
        trip &&
        row.routeId === trip.routeId &&
        row.effectiveFrom <= trip.tripDate &&
        (!row.effectiveUntil || row.effectiveUntil >= trip.tripDate) &&
        (row.serviceMode === "BOTH" || row.serviceMode === trip?.direction),
    ) ?? [];
  const events = data?.events.filter((row) => row.tripId === trip?.id) ?? [];
  const openStopId = operationsQ.data?.reconciled?.stopsPending[0];
  const canScan = Boolean(
    openStopId &&
    operationsQ.data?.records.some((row) => row.recordKey === "STOP_ARRIVED:" + openStopId),
  );
  const tr = (en: string, hi: string) => (language === "hi" ? hi : en);
  const refresh = () => {
    void operationsQ.refetch();
    void queryClient.invalidateQueries({ queryKey: ["driver-workspace", schoolId, epoch] });
  };
  const statusM = useMutation({
    mutationFn: (status: "IN_PROGRESS" | "COMPLETED" | "DELAYED") =>
      mobileApi.patch(`/api/v1/school/transport/driver/trips/${trip?.id}/status`, {
        status,
        ...(status === "DELAYED" ? { reason: delayReason.trim() } : {}),
      }),
    onSuccess: (_response, status) => {
      if (status === "COMPLETED") stopDriverLocation();
      setDelayReason("");
      refresh();
    },
    onError: (error) => setNotice({ text: toConciseErrorMessage(error), tone: "error" }),
  });
  const attendanceM = useMutation({
    mutationFn: (input: {
      studentId: string;
      stopId: string;
      eventType: "BOARDED" | "PICKUP_ABSENT" | "DROPPED";
    }) =>
      mobileApi.post(`/api/v1/school/transport/trips/${trip?.id}/passengers`, {
        ...input,
        idempotencyKey: createIdempotencyKey("driver-passenger"),
      }),
    onSuccess: refresh,
    onError: (error) => setNotice({ text: toConciseErrorMessage(error), tone: "error" }),
  });
  const tabs = [
    { key: "home", label: tr("Home", "होम"), path: "/(roles)/driver" },
    { key: "route", label: tr("Route", "मार्ग"), path: "/(roles)/driver-route" },
    { key: "trip", label: tr("Trip", "यात्रा"), path: "/(roles)/driver-trip" },
    { key: "students", label: tr("Students", "विद्यार्थी"), path: "/(roles)/driver-students" },
    { key: "more", label: tr("More", "अधिक"), path: "/(roles)/driver-more" },
  ];
  const footer = (
    <SafeAreaView
      edges={["bottom"]}
      style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}
    >
      <View style={{ flexDirection: "row" }}>
        {tabs.map((tab) => (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: page === tab.key }}
            onPress={() =>
              router.replace({ pathname: tab.path, params: { tripId: trip?.id } } as never)
            }
            style={{
              flex: 1,
              minHeight: 56,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 2,
            }}
          >
            <AppText
              variant="micro"
              style={{
                color: page === tab.key ? colors.accent : colors.textSecondary,
                textAlign: "center",
              }}
            >
              {tab.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
  return (
    <RoleWorkspaceShell
      spec={TARGET_12_ROLE_REGISTRY.TRANSPORT_DRIVER}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      footer={footer}
    >
      <View style={{ gap: spacing.md }}>
        <ConfirmationDialog
          visible={!!pendingAttendance}
          title={
            pendingAttendance?.name ??
            tr("Confirm passenger attendance", "यात्री उपस्थिति की पुष्टि करें")
          }
          message={tr(
            "Confirm that the vehicle is safely stopped and the selected passenger record is correct.",
            "पुष्टि करें कि वाहन सुरक्षित रूप से रुका है और चुनी गई यात्री प्रविष्टि सही है।",
          )}
          onCancel={() => setPendingAttendance(null)}
          onConfirm={() => {
            if (pendingAttendance && pendingAttendance.tripId === trip?.id) {
              const { studentId, stopId, eventType } = pendingAttendance;
              attendanceM.mutate({ studentId, stopId, eventType });
            }
            setPendingAttendance(null);
          }}
        />
        {notice ? (
          <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
        ) : null}
        {page === "more" && data?.history.length ? (
          <>
            <SectionHeader title={tr("Recent trip history", "हाल की यात्राएँ")} />
            <SurfaceGroup>
              {data.history.map((row) => (
                <ListRow
                  key={row.id}
                  title={row.tripDate.slice(0, 10) + " · " + row.direction}
                  subtitle={row.status}
                />
              ))}
            </SurfaceGroup>
          </>
        ) : null}
        {query.isLoading && !data ? (
          <DashboardSkeleton />
        ) : query.isError ? (
          <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : !trip ? (
          <EmptyState title={tr("No assigned duty", "कोई ड्यूटी निर्धारित नहीं है")} />
        ) : (
          <>
            {data && data.trips.length > 1 ? (
              <SurfaceGroup>
                {data.trips.map((row, index) => (
                  <ListRow
                    key={row.id}
                    title={`${row.direction} · ${row.tripDate.slice(0, 10)}`}
                    subtitle={row.status}
                    showDivider={index < data.trips.length - 1}
                    onPress={() => router.setParams({ tripId: row.id })}
                  />
                ))}
              </SurfaceGroup>
            ) : null}
            {page === "home" ? (
              <>
                <SectionHeader title={tr("Assigned duty", "निर्धारित ड्यूटी")} />
                <SurfaceGroup>
                  <ListRow title={vehicle?.vehicleNo ?? "—"} subtitle={vehicle?.registrationNo} />
                  <ListRow title={route?.name ?? "—"} subtitle={route?.code} />
                  <ListRow
                    title={tr("Assigned students", "निर्धारित विद्यार्थी")}
                    subtitle={String(allocations.length)}
                  />
                </SurfaceGroup>
                <AppText>{trip.status.replace(/_/g, " ")}</AppText>
                <AppButton
                  label={tr("Open trip", "यात्रा खोलें")}
                  onPress={() =>
                    router.push({
                      pathname: "/(roles)/driver-trip",
                      params: { tripId: trip.id },
                    } as never)
                  }
                />
              </>
            ) : null}
            {page === "route" ? (
              <>
                <SectionHeader title={route?.name ?? tr("Assigned route", "निर्धारित मार्ग")} />
                {stops.some((stop) => stop.latitude !== null && stop.longitude !== null) ? (
                  <TransportInteractiveMap
                    vehicles={[]}
                    stops={stops}
                    providerMessage={tr(
                      "Assigned stop map. Open navigation for road directions.",
                      "निर्धारित स्टॉप मानचित्र। सड़क मार्ग के लिए नेविगेशन खोलें।",
                    )}
                  />
                ) : null}
                <SurfaceGroup>
                  {stops.map((stop, index) => (
                    <ListRow
                      key={stop.id}
                      title={`${stop.stopOrder}. ${stop.name}`}
                      subtitle={
                        trip.direction === "PICKUP"
                          ? (stop.pickupTime ?? undefined)
                          : (stop.dropTime ?? undefined)
                      }
                      showDivider={index < stops.length - 1}
                      showChevron={stop.latitude !== null && stop.longitude !== null}
                      onPress={
                        stop.latitude !== null && stop.longitude !== null
                          ? () => {
                              void Linking.openURL(
                                `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(stop.latitude + "," + stop.longitude)}&travelmode=driving&dir_action=navigate`,
                              ).catch(() =>
                                setNotice({
                                  text: tr("Could not open navigation", "नेविगेशन नहीं खुल सका"),
                                  tone: "error",
                                }),
                              );
                            }
                          : undefined
                      }
                    />
                  ))}
                </SurfaceGroup>
              </>
            ) : null}
            {page === "trip" ? (
              <>
                <SectionHeader title={tr("Current trip", "वर्तमान यात्रा")} />
                <SurfaceGroup>
                  <ListRow
                    title={route?.name ?? "—"}
                    subtitle={`${vehicle?.vehicleNo ?? "—"} · ${trip.direction}`}
                  />
                  <ListRow
                    title={tr("Scheduled departure", "निर्धारित प्रस्थान")}
                    subtitle={new Date(trip.scheduledDepartAt).toLocaleTimeString(
                      language === "hi" ? "hi-IN" : "en-IN",
                      { hour: "2-digit", minute: "2-digit" },
                    )}
                  />
                  <ListRow
                    title={tr("Passenger records", "यात्री रिकॉर्ड")}
                    subtitle={`${events.length} / ${allocations.length}`}
                  />
                </SurfaceGroup>
                {(trip.status === "READY" || trip.status === "DELAYED") &&
                !isDriverTripLocationActive(trip.status, trip.actualDepartAt) ? (
                  <AppButton
                    label={tr("Start trip", "यात्रा शुरू करें")}
                    disabled={!operationsQ.data?.departureCleared && !operationsQ.data?.manifest}
                    loading={statusM.isPending}
                    onPress={() => statusM.mutate("IN_PROGRESS")}
                  />
                ) : null}
                {isDriverTripLocationActive(trip.status, trip.actualDepartAt) ? (
                  <AppButton
                    label={tr("End trip", "यात्रा समाप्त करें")}
                    disabled={
                      !operationsQ.data?.records.some((row) => row.kind === "FINAL_APPROVED")
                    }
                    loading={statusM.isPending}
                    onPress={() => statusM.mutate("COMPLETED")}
                  />
                ) : null}
                <AppText tone="secondary">
                  {trip.direction === "DROP"
                    ? tr(
                        "Drop completion needs verified handover. Contact the transport manager.",
                        "ड्रॉप समाप्त करने के लिए सत्यापित हैंडओवर आवश्यक है। परिवहन प्रबंधक से संपर्क करें।",
                      )
                    : tr(
                        "Resolve passenger records before completion.",
                        "समाप्त करने से पहले यात्री रिकॉर्ड पूरे करें।",
                      )}
                </AppText>
              </>
            ) : null}
            {page === "trip" && ["READY", "IN_PROGRESS"].includes(trip.status) ? (
              <View style={{ gap: spacing.sm }}>
                <TextInputField
                  label={tr("Delay reason (enter while parked)", "देरी का कारण (वाहन रोककर भरें)")}
                  value={delayReason}
                  onChangeText={setDelayReason}
                  maxLength={300}
                />
                <AppButton
                  label={tr("Report delay", "देरी की सूचना दें")}
                  disabled={!delayReason.trim()}
                  loading={statusM.isPending}
                  onPress={() => statusM.mutate("DELAYED")}
                />
              </View>
            ) : null}
            {page === "students" ? (
              <>
                <SectionHeader title={tr("Assigned students", "निर्धारित विद्यार्थी")} />
                <AppText tone="secondary">
                  {tr(
                    "Record attendance only while safely stopped.",
                    "सुरक्षित रूप से रुकने पर ही उपस्थिति दर्ज करें।",
                  )}
                </AppText>
                {trip.direction === "PICKUP" &&
                isDriverTripLocationActive(trip.status, trip.actualDepartAt) &&
                canScan &&
                openStopId ? (
                  <DriverStudentScanner
                    key={trip.id + ":" + openStopId}
                    tripId={trip.id}
                    stopId={openStopId}
                    onStudent={(student) =>
                      setPendingAttendance({
                        tripId: trip.id,
                        studentId: student.id,
                        name: student.name,
                        stopId: openStopId,
                        eventType: "BOARDED",
                      })
                    }
                  />
                ) : null}
                <SurfaceGroup>
                  {allocations.map((allocation, index) => {
                    const event = events.find((row) => row.studentId === allocation.studentId);
                    const stopId = allocation.pickupRouteStopId;
                    const records = operationsQ.data?.records ?? [];
                    const stopOpen =
                      stopId &&
                      records.some((row) => row.recordKey === "STOP_ARRIVED:" + stopId) &&
                      !records.some((row) => row.recordKey === "STOP_COMPLETED:" + stopId);
                    const student = data?.students.find((row) => row.id === allocation.studentId);
                    return (
                      <View key={allocation.id} style={{ gap: spacing.xs }}>
                        <ListRow
                          title={student?.preferredDisplayName ?? allocation.studentId}
                          subtitle={`${student?.admissionNumber ?? ""} · ${event?.eventType ?? tr("Pending", "लंबित")}`}
                          showDivider={index < allocations.length - 1}
                        />
                        {trip.direction === "PICKUP" &&
                        isDriverTripLocationActive(trip.status, trip.actualDepartAt) &&
                        stopOpen &&
                        stopId &&
                        !event ? (
                          <View style={{ flexDirection: "row", gap: spacing.xs, flexWrap: "wrap" }}>
                            <AppButton
                              compact
                              label={tr("Boarded", "सवार")}
                              loading={attendanceM.isPending}
                              onPress={() =>
                                setPendingAttendance({
                                  tripId: trip.id,
                                  studentId: allocation.studentId,
                                  stopId,
                                  eventType: "BOARDED",
                                })
                              }
                            />
                            <AppButton
                              compact
                              variant="secondary"
                              label={tr("Absent", "अनुपस्थित")}
                              loading={attendanceM.isPending}
                              onPress={() =>
                                setPendingAttendance({
                                  tripId: trip.id,
                                  studentId: allocation.studentId,
                                  stopId,
                                  eventType: "PICKUP_ABSENT",
                                })
                              }
                            />
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </SurfaceGroup>
              </>
            ) : null}
            {page === "home" || page === "trip" ? (
              <DriverLocationControls
                tripId={trip.id}
                enabled={!!data?.locationSharingEnabled}
                active={isDriverTripLocationActive(trip.status, trip.actualDepartAt)}
              />
            ) : null}
            {page !== "home" ? (
              <DriverTripOperations
                key={trip.id + ":" + page}
                tripId={trip.id}
                vehicleId={trip.vehicleId}
                direction={trip.direction}
                status={trip.status}
                actualDepartAt={trip.actualDepartAt}
                stops={stops}
                section={page}
              />
            ) : null}
            {page === "more" ? (
              <>
                {vehicle ? (
                  <>
                    <SectionHeader title={tr("Assigned vehicle", "निर्धारित वाहन")} />
                    <SurfaceGroup>
                      <ListRow title={vehicle.vehicleNo} subtitle={vehicle.registrationNo} />
                      <ListRow
                        title={[vehicle.manufacturer, vehicle.model, vehicle.fuelType]
                          .filter(Boolean)
                          .join(" · ")}
                        subtitle={vehicle.odometerKm + " km"}
                      />
                    </SurfaceGroup>
                    <SectionHeader title={tr("Vehicle document validity", "वाहन दस्तावेज़ वैधता")} />
                    {(data?.documents ?? [])
                      .filter((doc) => doc.vehicleId === vehicle.id)
                      .map((doc) => (
                        <ListRow
                          key={doc.id}
                          title={doc.documentType.replaceAll("_", " ")}
                          subtitle={[doc.verificationStatus, doc.expiresAt?.slice(0, 10)]
                            .filter(Boolean)
                            .join(" · ")}
                        />
                      ))}
                  </>
                ) : null}
                <SectionHeader title={tr("My workspace", "मेरा कार्यस्थल")} />
                <SurfaceGroup>
                  <ListRow
                    title={tr("My attendance", "मेरी उपस्थिति")}
                    showChevron
                    onPress={() => router.push("/(employee)/attendance" as never)}
                  />
                  <ListRow
                    title={tr("My employee documents", "मेरे कर्मचारी दस्तावेज़")}
                    showChevron
                    onPress={() => router.push("/(employee)/documents" as never)}
                  />
                  <ListRow
                    title={tr("My leave", "मेरा अवकाश")}
                    showChevron
                    onPress={() => router.push("/(employee)/leave" as never)}
                  />
                  <ListRow
                    title={tr("Notifications", "सूचनाएँ")}
                    showChevron
                    onPress={() => router.push("/(shared)/notifications" as never)}
                  />
                </SurfaceGroup>
              </>
            ) : null}
          </>
        )}
      </View>
    </RoleWorkspaceShell>
  );
}
