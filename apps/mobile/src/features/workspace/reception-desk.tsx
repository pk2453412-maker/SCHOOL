import React, { useRef, useState } from "react";
import { Modal, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { VerificationCode } from "@/components/forms/VerificationCode";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  ConfirmationDialog,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

type Visitor = {
  id: string;
  visitorName: string;
  purpose: string;
  status: string;
};

type Appointment = {
  id: string;
  visitorName: string;
  purpose: string;
  scheduledAt: string;
  status: string;
};

type VisitorPass = Visitor & { passToken: string; passExpiresAt: string };

type CheckInRequest = {
  visitorName: string;
  purpose: string;
  visitorCount: number;
  idempotencyKey: string;
};

export function ReceptionDesk() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const queryClient = useQueryClient();
  const permissions = new Set(bootstrap?.capabilities.permissions);
  const canView = permissions.has("visitors.view");
  const canCreate = permissions.has("visitors.create");
  const canUpdate = permissions.has("visitors.update");
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [partySize, setPartySize] = useState("1");
  const [departing, setDeparting] = useState<Visitor | null>(null);
  const [pass, setPass] = useState<VisitorPass | null>(null);
  const [apptName, setApptName] = useState("");
  const [apptPurpose, setApptPurpose] = useState("");
  const [apptAt, setApptAt] = useState("");
  const lastCheckIn = useRef<CheckInRequest | null>(null);
  const lastAppointment = useRef<{ visitorName: string; purpose: string; scheduledAt: string; idempotencyKey: string } | null>(null);
  const queryKey = ["ops-reception", bootstrap?.school.id, bootstrap?.branch.currentBranch?.id, epoch];
  const visitors = useQuery({
    queryKey,
    queryFn: ({ signal }) => mobileApi.get<{ visitors: Visitor[]; appointments?: Appointment[] }>(
      "/api/v1/school/front-office?limit=50", { signal },
    ),
    enabled: canView,
  });
  const createAppointment = useMutation({
    mutationFn: (input: { visitorName: string; purpose: string; scheduledAt: string; idempotencyKey: string }) =>
      mobileApi.post("/api/v1/school/front-office/appointments", input),
    onSuccess: async () => {
      lastAppointment.current = null;
      setApptName("");
      setApptPurpose("");
      setApptAt("");
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const cancelAppointment = useMutation({
    mutationFn: (appointmentId: string) =>
      mobileApi.patch(`/api/v1/school/front-office/appointments/${encodeURIComponent(appointmentId)}`, {
        status: "CANCELLED",
        reason: "Cancelled from mobile reception desk",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const checkIn = useMutation({
    mutationFn: (input: CheckInRequest) => mobileApi.post<{ visitor: VisitorPass }>("/api/v1/school/front-office/visitors", input),
    onSuccess: async ({ visitor }) => {
      lastCheckIn.current = null;
      setName("");
      setPurpose("");
      setPartySize("1");
      if (visitor.status === "CHECKED_IN" && visitor.passToken) setPass(visitor);
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const checkOut = useMutation({
    mutationFn: (visitorId: string) => mobileApi.patch(
      `/api/v1/school/front-office/visitors/${encodeURIComponent(visitorId)}/checkout`,
      { idempotencyKey: createIdempotencyKey("visitor-out") },
    ),
    onSuccess: async () => {
      setDeparting(null);
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const visitorName = name.trim();
  const visitPurpose = purpose.trim();
  const visitorCount = Number(partySize);
  const valid = visitorName.length >= 2 && visitPurpose.length >= 3 &&
    /^\d+$/.test(partySize) && visitorCount >= 1 && visitorCount <= 20;

  return (
    <View style={{ gap: spacing.md }}>
      {canCreate ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Visitor check-in")} />
          <TextInputField label={t("Visitor name")} value={name} onChangeText={setName} maxLength={120} />
          <TextInputField label={t("Purpose")} value={purpose} onChangeText={setPurpose} maxLength={300} />
          <TextInputField label={t("Visitor count (1–20)")} value={partySize} onChangeText={setPartySize} keyboardType="number-pad" maxLength={2} />
          <AppButton
            label={t("Check in")}
            disabled={!valid}
            loading={checkIn.isPending}
            onPress={() => {
              if (!valid || checkIn.isPending) return;
              const prior = lastCheckIn.current;
              const same = prior?.visitorName === visitorName && prior.purpose === visitPurpose &&
                prior.visitorCount === visitorCount;
              const input = same ? prior : {
                visitorName, purpose: visitPurpose, visitorCount, idempotencyKey: createIdempotencyKey("visitor-in"),
              };
              lastCheckIn.current = input;
              checkIn.mutate(input);
            }}
          />
          {checkIn.isError ? <ApiQueryErrorState error={checkIn.error} /> : null}
        </View>
      ) : null}

      {canCreate ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Schedule appointment")} />
          <TextInputField label={t("Visitor name")} value={apptName} onChangeText={setApptName} maxLength={120} />
          <TextInputField label={t("Purpose")} value={apptPurpose} onChangeText={setApptPurpose} maxLength={300} />
          <TextInputField label="Date and time (YYYY-MM-DD HH:MM)" value={apptAt} onChangeText={setApptAt} placeholder="2026-12-20 10:30" maxLength={20} />
          <AppButton
            label={t("Schedule")}
            loading={createAppointment.isPending}
            disabled={apptName.trim().length < 2 || apptPurpose.trim().length < 3 || !apptAt.trim() || createAppointment.isPending}
            onPress={() => {
              const parsed = new Date(apptAt.trim().replace(" ", "T"));
              if (Number.isNaN(parsed.getTime())) return;
              const scheduledAt = parsed.toISOString();
              const prior = lastAppointment.current;
              const input = prior && prior.visitorName === apptName.trim() && prior.purpose === apptPurpose.trim() && prior.scheduledAt === scheduledAt
                ? prior
                : { visitorName: apptName.trim(), purpose: apptPurpose.trim(), scheduledAt, idempotencyKey: createIdempotencyKey("appointment") };
              lastAppointment.current = input;
              createAppointment.mutate(input);
            }}
          />
          {createAppointment.isError ? <ApiQueryErrorState error={createAppointment.error} /> : null}
        </View>
      ) : null}

      {canView && (visitors.data?.appointments?.length ?? 0) > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Appointments")} />
          <SurfaceGroup>
            {(visitors.data?.appointments ?? []).slice(0, 15).map((appointment, index, rows) => (
              <ListRow
                key={appointment.id}
                title={appointment.visitorName}
                subtitle={`${appointment.purpose} • ${new Date(appointment.scheduledAt).toLocaleString()}`}
                trailing={canUpdate && (appointment.status === "REQUESTED" || appointment.status === "CONFIRMED") ? (
                  <AppButton label={t("Cancel")} compact variant="outline" loading={cancelAppointment.isPending} disabled={cancelAppointment.isPending} onPress={() => cancelAppointment.mutate(appointment.id)} />
                ) : <StatusIndicator label={appointment.status} tone="info" showIcon={false} />}
                showDivider={index < rows.length - 1}
              />
            ))}
          </SurfaceGroup>
          {cancelAppointment.isError ? <ApiQueryErrorState error={cancelAppointment.error} /> : null}
        </View>
      ) : null}

      {canView ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Visitors")} />
          {visitors.isLoading ? <ListSkeleton rows={3} /> : visitors.isError ? (
            <ApiQueryErrorState error={visitors.error} onRetry={() => void visitors.refetch()} />
          ) : !visitors.data?.visitors.length ? (
            <EmptyState title={t("No visitors recorded")} />
          ) : (
            <SurfaceGroup>
              {visitors.data.visitors.map((visitor, index, rows) => {
                const checkedIn = visitor.status === "CHECKED_IN";
                return (
                  <ListRow
                    key={visitor.id}
                    title={visitor.visitorName}
                    subtitle={visitor.purpose}
                    trailing={<StatusIndicator label={t(checkedIn ? "Checked in" : "Visitor checked out")} tone={checkedIn ? "success" : "neutral"} />}
                    showChevron={checkedIn && canUpdate}
                    showDivider={index < rows.length - 1}
                    onPress={checkedIn && canUpdate ? () => { checkOut.reset(); setDeparting(visitor); } : undefined}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      ) : null}
      <ConfirmationDialog
        visible={Boolean(departing)}
        title={t("Check out visitor")}
        message={departing?.visitorName ?? ""}
        confirmLabel={t("Check out")}
        busy={checkOut.isPending}
        onCancel={() => {
          if (!checkOut.isPending) setDeparting(null);
        }}
        onConfirm={() => {
          if (!canUpdate || !departing || checkOut.isPending) return;
          checkOut.mutate(departing.id, { onError: () => setDeparting(null) });
        }}
      />
      {checkOut.isError ? <ApiQueryErrorState error={checkOut.error} /> : null}
      {pass ? (
        <Modal visible animationType="slide" onRequestClose={() => setPass(null)}>
          <AppScreen header={<ScreenHeader title={t("Visitor pass")} />}>
            <SurfaceGroup style={{ alignItems: "center", padding: spacing.xl, gap: spacing.sm }}>
              <AppText variant="rowTitle">{pass.visitorName}</AppText>
              <AppText variant="body">{pass.purpose}</AppText>
              <VerificationCode value={`VISITOR:${pass.passToken}`} size={160} />
              <AppText variant="meta" tone="secondary">
                {t("Expires")} {new Date(pass.passExpiresAt).toLocaleString()}
              </AppText>
            </SurfaceGroup>
            <AppButton label={t("Close")} variant="outline" onPress={() => setPass(null)} />
          </AppScreen>
        </Modal>
      ) : null}
    </View>
  );
}
