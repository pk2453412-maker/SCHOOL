import React, { useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, Plus } from "lucide-react-native";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { formatSchoolDateTime, getSchoolDateIso, toSchoolDateTimeIso } from "@arclivo/operations/front-office";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  findHostAppointmentConflict,
  hasReceptionPermission,
  invalidateReceptionist,
  type ReceptionAppointmentRow,
  type ReceptionistDashboardPayload,
} from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { useAuthStore } from "@/stores/auth.store";

type ApptFilter = "ALL" | "TODAY" | "REQUESTED" | "CONFIRMED" | "COMPLETED" | "CLOSED";
type TransitionStatus = "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

export default function ReceptionistAppointmentsScreen() {
  const { action } = useLocalSearchParams<{ action?: string }>();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useReceptionistLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const canView = hasReceptionPermission(bootstrap, "visitors.view");
  const canCreate = hasReceptionPermission(bootstrap, "visitors.create");
  const canUpdate = hasReceptionPermission(bootstrap, "visitors.update");

  const [filter, setFilter] = useState<ApptFilter>("ALL");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(action === "new" && canCreate);

  const [visitorName, setVisitorName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [hostEmployeeId, setHostEmployeeId] = useState("");
  const [purpose, setPurpose] = useState("");
  const [dateTimeText, setDateTimeText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedAppt, setSelectedAppt] = useState<ReceptionAppointmentRow | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [confirmTransition, setConfirmTransition] = useState<TransitionStatus | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const lastApptKey = useRef<{ sig: string; key: string } | null>(null);

  const dashQ = useQuery({
    queryKey: ["rec-dashboard", schoolId, branchId, epoch],
    enabled: Boolean(schoolId) && (canView || canCreate),
    queryFn: ({ signal }) =>
      mobileApi.get<ReceptionistDashboardPayload>(MOBILE_ENDPOINTS.dashboard("receptionist"), {
        signal,
      }),
  });

  const appointments = useMemo(() => dashQ.data?.appointments ?? [], [dashQ.data?.appointments]);
  const hosts = useMemo(() => dashQ.data?.hosts ?? [], [dashQ.data?.hosts]);
  const schoolTimezone = dashQ.data?.timezone ?? bootstrap?.school.timezone ?? "UTC";
  const todayIso = dashQ.data?.todayIso ?? getSchoolDateIso(new Date(), schoolTimezone);
  const appointmentDateLabel = (value: string) => formatSchoolDateTime(value, schoolTimezone) ?? value;

  const hostOptions = useMemo(
    () => [
      { label: "General Reception / Unassigned", value: "" },
      ...hosts.map((h) => ({
        label: h.displayName,
        value: h.id,
        subtitle: [h.department, h.designation].filter(Boolean).join(" • ") || undefined,
      })),
    ],
    [hosts],
  );

  const parsedScheduledIso = useMemo(() => {
    if (!dateTimeText.trim()) return "";
    return toSchoolDateTimeIso(dateTimeText, schoolTimezone) ?? "";
  }, [dateTimeText, schoolTimezone]);

  const conflictAppt = useMemo(
    () => findHostAppointmentConflict(appointments, hostEmployeeId || undefined, parsedScheduledIso),
    [appointments, hostEmployeeId, parsedScheduledIso],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (filter === "TODAY" && getSchoolDateIso(new Date(a.scheduledAt), schoolTimezone) !== todayIso) return false;
      if (filter === "REQUESTED" && a.status !== "REQUESTED") return false;
      if (filter === "CONFIRMED" && a.status !== "CONFIRMED") return false;
      if (filter === "COMPLETED" && a.status !== "COMPLETED") return false;
      if (filter === "CLOSED" && !["CANCELLED", "NO_SHOW"].includes(a.status)) return false;
      if (!q) return true;
      return (
        a.visitorName.toLowerCase().includes(q) ||
        (a.hostName ?? "").toLowerCase().includes(q) ||
        a.purpose.toLowerCase().includes(q)
      );
    });
  }, [appointments, filter, todayIso, search, schoolTimezone]);

  const createMut = useMutation({
    mutationFn: (payload: {
      visitorName: string;
      contactPhone?: string;
      hostEmployeeId?: string;
      purpose: string;
      scheduledAt: string;
      idempotencyKey: string;
    }) => mobileApi.post("/api/v1/school/front-office/appointments", payload),
    onSuccess: () => {
      lastApptKey.current = null;
      invalidateReceptionist(queryClient);
      setCreateOpen(false);
      setVisitorName("");
      setContactPhone("");
      setHostEmployeeId("");
      setPurpose("");
      setDateTimeText("");
      setFormError(null);
      setNotice({ text: "Appointment scheduled.", tone: "success" });
    },
    onError: (err) => {
      setFormError(toConciseErrorMessage(err));
    },
  });

  const transitionMut = useMutation({
    mutationFn: (vars: { id: string; status: TransitionStatus; reason?: string }) =>
      mobileApi.patch(`/api/v1/school/front-office/appointments/${encodeURIComponent(vars.id)}`, {
        status: vars.status,
        ...(vars.reason?.trim() ? { reason: vars.reason.trim() } : {}),
      }),
    onSuccess: (_res, vars) => {
      invalidateReceptionist(queryClient);
      setConfirmTransition(null);
      setSelectedAppt(null);
      setReason("");
      setReasonError(null);
      setNotice({ text: `Appointment marked ${vars.status.toLowerCase()}.`, tone: "success" });
    },
    onError: (err) => {
      setConfirmTransition(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  if (!canView && !canCreate) {
    return (
      <AppScreen header={<AppHeader title={t("Appointments")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const submitBooking = () => {
    if (visitorName.trim().length < 2) {
      setFormError("Visitor name must be at least 2 characters.");
      return;
    }
    if (purpose.trim().length < 3) {
      setFormError("Purpose must be at least 3 characters.");
      return;
    }
    if (!parsedScheduledIso) {
      setFormError("Enter a valid date and time (YYYY-MM-DD HH:MM).");
      return;
    }
    if (conflictAppt) {
      setFormError(
        `Host already has an appointment with ${conflictAppt.visitorName} around ${appointmentDateLabel(conflictAppt.scheduledAt)}.`,
      );
      return;
    }
    setFormError(null);
    const sig = JSON.stringify([visitorName.trim(), hostEmployeeId, purpose.trim(), parsedScheduledIso]);
    const idempotencyKey =
      lastApptKey.current?.sig === sig
        ? lastApptKey.current.key
        : createIdempotencyKey("appointment");
    lastApptKey.current = { sig, key: idempotencyKey };
    createMut.mutate({
      visitorName: visitorName.trim(),
      contactPhone: contactPhone.trim() || undefined,
      hostEmployeeId: hostEmployeeId || undefined,
      purpose: purpose.trim(),
      scheduledAt: parsedScheduledIso,
      idempotencyKey,
    });
  };

  const triggerTransition = (next: TransitionStatus) => {
    if ((next === "CANCELLED" || next === "NO_SHOW") && !reason.trim()) {
      setReasonError("Please provide a reason for cancellation or no-show.");
      return;
    }
    setReasonError(null);
    setConfirmTransition(next);
  };

  return (
    <AppScreen
      refreshing={dashQ.isRefetching}
      onRefresh={() => void dashQ.refetch()}
      header={
        <AppHeader
          title={t("Appointments")}
          subtitle={bootstrap?.school.name}
          rightAction={
            canCreate ? (
              <IconButton
                accessibilityLabel={t("Book Appointment")}
                onPress={() => setCreateOpen(true)}
                icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      <LeadershipContextBar />

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search appointments by visitor, host or purpose"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          {(
            [
              { key: "ALL", label: t("All") },
              { key: "TODAY", label: t("Today") },
              { key: "REQUESTED", label: t("Requested") },
              { key: "CONFIRMED", label: t("Confirmed") },
              { key: "COMPLETED", label: t("Completed") },
              { key: "CLOSED", label: t("Cancelled") },
            ] as const
          ).map((chip) => (
            <FilterChip
              key={chip.key}
              label={chip.label}
              selected={filter === chip.key}
              onPress={() => setFilter(chip.key)}
            />
          ))}
        </View>
      </ScrollView>

      {dashQ.isLoading && !dashQ.data ? (
        <ListSkeleton rows={5} />
      ) : dashQ.isError ? (
        <ApiQueryErrorState error={dashQ.error} onRetry={() => void dashQ.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No appointments in this view"
          description="Tap + to schedule a new school visit appointment"
        />
      ) : (
        <SurfaceGroup>
          {filtered.map((appt, idx, arr) => (
            <ListRow
              key={appt.id}
              title={appt.visitorName}
              subtitle={`${appt.purpose}${appt.hostName ? ` • Host: ${appt.hostName}` : ""} • ${appointmentDateLabel(appt.scheduledAt)}`}
              leading={<CalendarClock size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              trailing={
                <StatusIndicator
                  label={appt.status.replace(/_/g, " ")}
                  tone={
                    appt.status === "COMPLETED" || appt.status === "CONFIRMED"
                      ? "success"
                      : appt.status === "REQUESTED"
                        ? "warning"
                        : "neutral"
                  }
                  showIcon={false}
                />
              }
              showChevron={canUpdate && ["REQUESTED", "CONFIRMED"].includes(appt.status)}
              showDivider={idx < arr.length - 1}
              onPress={
                canUpdate && ["REQUESTED", "CONFIRMED"].includes(appt.status)
                  ? () => {
                      setSelectedAppt(appt);
                      setReason("");
                      setReasonError(null);
                    }
                  : undefined
              }
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet
        visible={createOpen}
        title={t("Book Appointment")}
        onClose={() => setCreateOpen(false)}
      >
        <View style={{ gap: spacing.sm }}>
          <TextInputField
            label={t("Visitor Name")}
            required
            value={visitorName}
            onChangeText={setVisitorName}
            placeholder="Full name"
          />
          <TextInputField
            label={t("Contact Phone")}
            value={contactPhone}
            onChangeText={setContactPhone}
            keyboardType="phone-pad"
            placeholder="Optional phone"
          />
          <SelectInput
            label={t("Person to Meet")}
            value={hostEmployeeId}
            options={hostOptions}
            onSelect={setHostEmployeeId}
          />
          <TextInputField
            label={t("Purpose")}
            required
            value={purpose}
            onChangeText={setPurpose}
            placeholder="Meeting purpose"
          />
          <TextInputField
            label="Scheduled Date & Time (YYYY-MM-DD HH:MM)"
            required
            value={dateTimeText}
            onChangeText={setDateTimeText}
            placeholder="2026-12-23 11:30"
          />
          {conflictAppt ? (
            <SurfaceGroup style={{ padding: spacing.sm, gap: spacing.xs }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                <AlertTriangle size={16} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="bodyMedium" color={colors.error}>
                  {t("Host Slot Conflict")}
                </AppText>
              </View>
              <AppText variant="micro" tone="secondary">
                {conflictAppt.visitorName} is already booked at{" "}
                {appointmentDateLabel(conflictAppt.scheduledAt)}.
              </AppText>
            </SurfaceGroup>
          ) : null}
          {formError ? (
            <AppText variant="micro" color={colors.error}>
              {formError}
            </AppText>
          ) : null}
          <AppButton
            label={t("Book Appointment")}
            loading={createMut.isPending}
            onPress={submitBooking}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(selectedAppt) && !confirmTransition}
        title={selectedAppt?.visitorName ?? t("Appointments")}
        onClose={() => setSelectedAppt(null)}
      >
        {selectedAppt ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="bodyMedium">
              {selectedAppt.purpose}
              {selectedAppt.hostName ? ` • Host: ${selectedAppt.hostName}` : ""}
            </AppText>
            <AppText variant="micro" tone="secondary">
              {appointmentDateLabel(selectedAppt.scheduledAt)} • {selectedAppt.status}
            </AppText>
            <TextInputField
              label="Decision / Cancellation Reason"
              placeholder="Required when cancelling or marking no-show"
              value={reason}
              onChangeText={(txt) => {
                setReason(txt);
                if (reasonError) setReasonError(null);
              }}
              error={reasonError ?? undefined}
            />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {selectedAppt.status === "REQUESTED" ? (
                <AppButton
                  label={t("Confirm")}
                  variant="primary"
                  compact
                  onPress={() => triggerTransition("CONFIRMED")}
                />
              ) : null}
              {selectedAppt.status === "CONFIRMED" ? (
                <>
                  <AppButton
                    label={t("Complete")}
                    variant="primary"
                    compact
                    onPress={() => triggerTransition("COMPLETED")}
                  />
                  <AppButton
                    label={t("No Show")}
                    variant="outline"
                    compact
                    onPress={() => triggerTransition("NO_SHOW")}
                  />
                </>
              ) : null}
              <AppButton
                label={t("Cancel")}
                variant="danger"
                compact
                onPress={() => triggerTransition("CANCELLED")}
              />
            </View>
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmTransition && selectedAppt)}
        title="Update Appointment"
        message={`Update appointment for "${selectedAppt?.visitorName ?? ""}" to ${confirmTransition ?? ""}?`}
        confirmLabel={confirmTransition ?? "Confirm"}
        destructive={confirmTransition === "CANCELLED" || confirmTransition === "NO_SHOW"}
        busy={transitionMut.isPending}
        onCancel={() => setConfirmTransition(null)}
        onConfirm={() => {
          if (!selectedAppt || !confirmTransition) return;
          transitionMut.mutate({
            id: selectedAppt.id,
            status: confirmTransition,
            reason: reason.trim() || undefined,
          });
        }}
      />
    </AppScreen>
  );
}
