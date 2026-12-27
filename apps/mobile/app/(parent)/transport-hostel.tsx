import { hostelTimes, schoolDateTime, studentSchoolDate } from "@arclivo/portal-core";
import { ParentHostelConsent } from "@/features/hostel/ParentHostelConsent";
import React, { useState } from "react";
import { View } from "react-native";
import { toConciseErrorMessage } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import {
  useParentTransportHostel,
  useSubmitParentHostelLeave,
  useSwitchParentChild,
} from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentTransportHostelScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const thQ = useParentTransportHostel(activeChild?.id);
  const data = thQ.data;
  const hostelLeaveMutation = useSubmitParentHostelLeave(activeChild?.id);

  const [leaveSheetOpen, setLeaveSheetOpen] = useState(false);
  const [destination, setDestination] = useState("");
  const [reason, setReason] = useState("");
  const zone = bootstrap?.school.timezone ?? "Asia/Kolkata";
  const [departureTime, setDepartureTime] = useState("09:00"),
    [returnTime, setReturnTime] = useState("18:00");
  const [departureDate, setDepartureDate] = useState(studentSchoolDate(new Date(), zone));
  const [returnDate, setReturnDate] = useState(studentSchoolDate(new Date(), zone));
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const handleSubmitHostelLeave = () => {
    setErrMsg(null);
    if (destination.trim().length < 2 || reason.trim().length < 3) {
      setErrMsg(t("Enter destination and reason before submitting."));
      return;
    }
    if (hostelLeaveMutation.isPending || !activeChild) return;
    const times = hostelTimes(
      departureDate + "T" + departureTime,
      returnDate + "T" + returnTime,
      zone,
    );
    if ("error" in times && times.error) {
      setErrMsg(t(times.error));
      return;
    }
    hostelLeaveMutation.mutate(
      {
        destination: destination.trim(),
        reason: reason.trim(),
        ...times,
      },
      {
        onSuccess: () => {
          setLeaveSheetOpen(false);
          setDestination("");
          setReason("");
          setToast(t("Hostel outpass / leave request submitted."));
        },
        onError: (err) => setErrMsg(toConciseErrorMessage(err)),
      },
    );
  };

  return (
    <AppScreen
      refreshing={thQ.isRefetching}
      onRefresh={activeChild ? () => void thQ.refetch() : undefined}
      header={
        <ScreenHeader title={t("Transport & Hostel")} subtitle={activeChild?.fullName} showBack />
      }
    >
      {toast ? <Toast message={toast} tone="success" /> : null}

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : thQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : thQ.isError ? (
        <ApiQueryErrorState error={thQ.error} onRetry={() => void thQ.refetch()} />
      ) : !data?.transport && !data?.hostel ? (
        <EmptyState
          title={t("No transport or hostel allocation")}
          description={t(
            "Assigned bus routes and boarding details appear here once allocated by the school.",
          )}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {data.transport ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("School Transport") + " · " + zone} />
              <SurfaceGroup>
                <ListRow
                  title={data.transport.routeName}
                  subtitle={[
                    data.transport.routeCode,
                    data.transport.serviceMode.replace(/_/g, " "),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    data.transport.latestTripStatus ? (
                      <StatusIndicator
                        label={data.transport.latestTripStatus.replace(/_/g, " ")}
                        tone="accent"
                        showIcon={false}
                      />
                    ) : undefined
                  }
                />
                {data.transport.vehicleNumber || data.transport.vehicleName ? (
                  <ListRow
                    title={t("Vehicle")}
                    trailing={
                      <AppText variant="meta" tabular>
                        {[data.transport.vehicleName, data.transport.vehicleNumber]
                          .filter(Boolean)
                          .join(" · ")}
                      </AppText>
                    }
                  />
                ) : null}
                {data.transport.pickupPoint ? (
                  <ListRow
                    title={t("Pickup Stop")}
                    subtitle={
                      data.transport.pickupTime
                        ? `${t("Scheduled")}: ${data.transport.pickupTime}`
                        : undefined
                    }
                    trailing={<AppText variant="meta">{data.transport.pickupPoint}</AppText>}
                  />
                ) : null}
                {data.transport.dropoffPoint ? (
                  <ListRow
                    title={t("Drop-off Stop")}
                    subtitle={
                      data.transport.dropoffTime
                        ? `${t("Scheduled")}: ${data.transport.dropoffTime}`
                        : undefined
                    }
                    trailing={<AppText variant="meta">{data.transport.dropoffPoint}</AppText>}
                  />
                ) : null}
                <ListRow
                  title={t("Live Vehicle Tracking")}
                  subtitle={
                    data.transport.liveTracking.available
                      ? `${t("Last telemetry signal")}: ${schoolDateTime(data.transport.liveTracking.recordedAt ?? "", zone)}`
                      : (data.transport.liveTracking.reason ??
                        t("Live telemetry is available only when school GPS tracking is active."))
                  }
                  trailing={
                    <StatusIndicator
                      label={data.transport.liveTracking.available ? t("Live") : t("Unavailable")}
                      tone={data.transport.liveTracking.available ? "success" : "neutral"}
                      showIcon={false}
                    />
                  }
                  showDivider={data.transport.recentEvents.length > 0}
                />
                {data.transport.recentEvents.map((ev, idx, arr) => (
                  <ListRow
                    key={ev.id}
                    title={ev.eventType.replace(/_/g, " ")}
                    subtitle={schoolDateTime(ev.occurredAt, zone)}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {data.hostel && activeChild && (
            <ParentHostelConsent key={activeChild.id} studentId={activeChild.id} />
          )}
          {data.hostel ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Hostel & Boarding")}
                actionLabel={t("Request Outpass")}
                onActionPress={() => {
                  setErrMsg(null);
                  setLeaveSheetOpen(true);
                }}
              />
              <SurfaceGroup>
                <ListRow
                  title={data.hostel.hostelName}
                  subtitle={data.hostel.buildingName ?? undefined}
                />
                <ListRow
                  title={t("Room & Bed")}
                  trailing={
                    <AppText variant="bodyMedium" tabular>
                      {t("Room")} {data.hostel.roomNumber} · {t("Bed")} {data.hostel.bedCode}
                    </AppText>
                  }
                  showDivider={data.hostel.leaveRequests.length > 0}
                />
                {data.hostel.leaveRequests.map((lr, idx, arr) => (
                  <ListRow
                    key={lr.id}
                    title={lr.destination}
                    subtitle={[
                      `${schoolDateTime(lr.departureAt, zone)} → ${schoolDateTime(lr.returnBy, zone)}`,
                      lr.decisionReason,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <StatusIndicator
                        label={lr.status}
                        tone={
                          lr.status === "APPROVED"
                            ? "success"
                            : lr.status === "REJECTED"
                              ? "error"
                              : "info"
                        }
                        showIcon={false}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
              {data.hostel.attendanceSummary && data.hostel.attendanceSummary.length > 0 ? (
                <>
                  <SectionHeader title={t("Recent Hostel Attendance")} />
                  <SurfaceGroup>
                    {data.hostel.attendanceSummary.slice(0, 7).map((obs, idx, arr) => (
                      <ListRow
                        key={`${obs.date}-${obs.session}-${idx}`}
                        title={`${obs.date} · ${obs.session}`}
                        trailing={
                          <StatusIndicator
                            label={obs.status}
                            tone={
                              obs.status === "PRESENT"
                                ? "success"
                                : obs.status === "ABSENT"
                                  ? "error"
                                  : "info"
                            }
                            showIcon={false}
                          />
                        }
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                </>
              ) : null}
              {data.hostel.messMenu && data.hostel.messMenu.length > 0 ? (
                <>
                  <SectionHeader title={t("Hostel Mess Menu")} />
                  <SurfaceGroup>
                    {data.hostel.messMenu.map((m, idx, arr) => (
                      <ListRow
                        key={m.id}
                        title={`${m.meal ?? m.title}${m.date ? ` · ${m.date}` : ""}`}
                        subtitle={m.items ?? undefined}
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                </>
              ) : null}
            </View>
          ) : null}
        </View>
      )}

      <BottomSheet
        visible={leaveSheetOpen}
        title={t("Hostel Outpass Request")}
        onClose={() => setLeaveSheetOpen(false)}
      >
        <TextInputField
          label={t("Destination / Guardian Pick-up")}
          required
          maxLength={240}
          value={destination}
          onChangeText={setDestination}
          placeholder={t("Home / Guardian address")}
        />
        <TextInputField
          label={t("Reason")}
          required
          maxLength={400}
          value={reason}
          onChangeText={setReason}
          placeholder={t("Reason for hostel leave")}
        />
        <TextInputField
          label={t("Departure Date (YYYY-MM-DD)")}
          value={departureDate}
          onChangeText={setDepartureDate}
        />
        <TextInputField
          label={t("Departure time (HH:mm)") + " · " + zone}
          value={departureTime}
          onChangeText={setDepartureTime}
        />
        <TextInputField
          label={t("Return Date (YYYY-MM-DD)")}
          value={returnDate}
          onChangeText={setReturnDate}
        />
        <TextInputField
          label={t("Return time (HH:mm)") + " · " + zone}
          value={returnTime}
          onChangeText={setReturnTime}
        />
        {errMsg ? (
          <AppText variant="micro" tone="error">
            {errMsg}
          </AppText>
        ) : null}
        <PrimaryButton
          label={hostelLeaveMutation.isPending ? t("Submitting...") : t("Submit Outpass")}
          loading={hostelLeaveMutation.isPending}
          disabled={hostelLeaveMutation.isPending}
          onPress={handleSubmitHostelLeave}
        />
      </BottomSheet>
    </AppScreen>
  );
}
