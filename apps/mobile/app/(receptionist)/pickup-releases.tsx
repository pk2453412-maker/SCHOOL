import React, { useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, ShieldAlert, UserCheck, XCircle } from "lucide-react-native";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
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
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  hasReceptionPermission,
  invalidateReceptionist,
  type PickupReleaseRow,
  type ReceptionistDashboardPayload,
} from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { useAuthStore } from "@/stores/auth.store";

type PickupFilter = "ALL" | "REQUESTED" | "RELEASED" | "REJECTED";

type HostelPassSummary = NonNullable<ReceptionistDashboardPayload["hostelGatePasses"]>[number];

export default function ReceptionistPickupReleasesScreen() {
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useReceptionistLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const canView = hasReceptionPermission(bootstrap, "visitors.view");
  const canUpdate = hasReceptionPermission(bootstrap, "visitors.update");

  const [filter, setFilter] = useState<PickupFilter>("REQUESTED");
  const [selected, setSelected] = useState<PickupReleaseRow | null>(null);
  const [selectedPass, setSelectedPass] = useState<HostelPassSummary | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [confirmKind, setConfirmKind] = useState<"RELEASE" | "REJECT" | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const lastReleaseKey = useRef<{ id: string; key: string } | null>(null);

  const dashQ = useQuery({
    queryKey: ["rec-dashboard", schoolId, branchId, epoch],
    enabled: Boolean(schoolId) && canView,
    queryFn: ({ signal }) =>
      mobileApi.get<ReceptionistDashboardPayload>(MOBILE_ENDPOINTS.dashboard("receptionist"), {
        signal,
      }),
  });

  const pickups = useMemo(
    () => dashQ.data?.pickupReleases ?? [],
    [dashQ.data?.pickupReleases],
  );

  const filtered = useMemo(() => {
    if (filter === "ALL") return pickups;
    return pickups.filter((p) => p.status === filter);
  }, [pickups, filter]);

  const releaseMut = useMutation({
    mutationFn: (vars: { pickupId: string; idempotencyKey: string }) =>
      mobileApi.post(
        `/api/v1/school/front-office/pickup-releases/${encodeURIComponent(vars.pickupId)}/release`,
        {
          identityVerified: true,
          idempotencyKey: vars.idempotencyKey,
        },
      ),
    onSuccess: () => {
      lastReleaseKey.current = null;
      invalidateReceptionist(queryClient);
      setConfirmKind(null);
      setSelected(null);
      setNotice({
        text: "Identity verified and physical student release recorded.",
        tone: "success",
      });
    },
    onError: (err) => {
      setConfirmKind(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const rejectMut = useMutation({
    mutationFn: (vars: { pickupId: string; reason: string }) =>
      mobileApi.patch(
        `/api/v1/school/front-office/pickup-releases/${encodeURIComponent(vars.pickupId)}/decision`,
        {
          decision: "REJECT",
          reason: vars.reason,
        },
      ),
    onSuccess: () => {
      invalidateReceptionist(queryClient);
      setConfirmKind(null);
      setSelected(null);
      setRejectReason("");
      setRejectError(null);
      setNotice({ text: "Early pickup request rejected and held.", tone: "success" });
    },
    onError: (err) => {
      setConfirmKind(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  if (!canView) {
    return (
      <AppScreen header={<AppHeader title={t("Student Early Departure")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={dashQ.isRefetching}
      onRefresh={() => void dashQ.refetch()}
      header={<AppHeader title={t("Student Early Departure")} showBack />}
    >
      <LeadershipContextBar />

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
          <ShieldAlert size={16} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />
          <AppText variant="bodyMedium">Guardian Consent + Independent ID Check Required</AppText>
        </View>
        <AppText variant="micro" tone="secondary">
          Never release a student via phone match, QR screenshot, or visitor pass alone. Releasing
          staff and consenting guardian must be different accounts.
        </AppText>
      </SurfaceGroup>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          {(
            [
              { key: "REQUESTED", label: t("Pending") },
              { key: "RELEASED", label: t("Released") },
              { key: "REJECTED", label: t("Rejected") },
              { key: "ALL", label: t("All") },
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
        <ListSkeleton rows={4} />
      ) : dashQ.isError ? (
        <ApiQueryErrorState error={dashQ.error} onRetry={() => void dashQ.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No pickup release requests"
          description="Verified guardian pickup requests will appear here before handover"
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`${t("Student Early Pickup")} (${filtered.length})`} />
          <SurfaceGroup>
            {filtered.map((p, idx, arr) => {
              const stuLabel =
                p.studentName ??
                (p.admissionNumber ? `Student ${p.admissionNumber}` : `Student ${p.studentId.slice(0, 8)}`);
              const classStr = [p.className, p.sectionName].filter(Boolean).join(" ");
              const sub = [
                classStr || null,
                `Pickup: ${p.pickupPersonName}`,
                `Guardian: ${p.guardianName ?? p.relationshipType ?? "Verified"}`,
                p.reason,
              ]
                .filter(Boolean)
                .join(" • ");
              return (
                <ListRow
                  key={p.id}
                  title={stuLabel}
                  subtitle={sub}
                  leading={
                    p.status === "RELEASED" ? (
                      <CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                    ) : p.status === "REJECTED" ? (
                      <XCircle size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
                    ) : (
                      <UserCheck
                        size={18}
                        color={p.authorizationValid === false ? colors.error : colors.warning}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    )
                  }
                  trailing={
                    <StatusIndicator
                      label={
                        p.authorizationValid === false && p.status === "REQUESTED"
                          ? t("Authorization Revoked")
                          : p.status
                      }
                      tone={
                        p.status === "RELEASED"
                          ? "success"
                          : p.status === "REJECTED" || p.authorizationValid === false
                            ? "error"
                            : "warning"
                      }
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => {
                    setSelected(p);
                    setRejectReason("");
                    setRejectError(null);
                  }}
                />
              );
            })}
          </SurfaceGroup>
        </View>
      )}

      {(dashQ.data?.hostelGatePasses ?? []).length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`${t("Authorized Hostel Gate Passes")} (${dashQ.data!.hostelGatePasses!.length})`} />
          <SurfaceGroup>
            {dashQ.data!.hostelGatePasses!.map((gp, idx, arr) => {
              const expired = gp.status === "APPROVED" && Date.parse(gp.validUntil) <= Date.now();
              return (
                <ListRow
                  key={gp.id}
                  title={`${gp.studentName ?? gp.passNumber} · #${gp.passNumber}`}
                  subtitle={[
                    gp.hostelName ?? "Hostel",
                    `Pickup: ${gp.pickupPersonName}`,
                    gp.purpose,
                    `Valid until ${new Date(gp.validUntil).toLocaleString()}`,
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                  trailing={
                    <StatusIndicator
                      label={expired ? t("Pass Expired") : gp.status}
                      tone={expired ? "error" : gp.status === "RELEASED" ? "warning" : gp.status === "RETURNED" ? "success" : "info"}
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => setSelectedPass(gp)}
                />
              );
            })}
          </SurfaceGroup>
        </View>
      ) : null}

      <BottomSheet
        visible={Boolean(selectedPass)}
        title={selectedPass ? `Hostel Gate Pass #${selectedPass.passNumber}` : "Hostel Gate Pass"}
        onClose={() => setSelectedPass(null)}
      >
        {selectedPass ? (
          <View style={{ gap: spacing.md }}>
            <SurfaceGroup>
              <ListRow
                title="Resident Student"
                subtitle={`${selectedPass.studentName ?? "Hostel Student"}${selectedPass.admissionNumber ? ` (${selectedPass.admissionNumber})` : ""} • ${selectedPass.hostelName ?? "Hostel"}`}
                showDivider
              />
              <ListRow
                title={t("Pickup Person")}
                subtitle={`${selectedPass.pickupPersonName} • Purpose: ${selectedPass.purpose}`}
                showDivider
              />
              <ListRow
                title="Gate Pass Status"
                subtitle={`Valid until ${new Date(selectedPass.validUntil).toLocaleString()}`}
                trailing={
                  <StatusIndicator
                    label={
                      selectedPass.status === "APPROVED" && Date.parse(selectedPass.validUntil) <= Date.now()
                        ? t("Pass Expired")
                        : selectedPass.status
                    }
                    tone={
                      selectedPass.status === "APPROVED" && Date.parse(selectedPass.validUntil) <= Date.now()
                        ? "error"
                        : "info"
                    }
                  />
                }
                showDivider={false}
              />
            </SurfaceGroup>
            <AppText variant="micro" tone="secondary">
              Front-desk gate check is read-only. Hostel Warden approval, valid time window, and in-person guardian ID verification are required for hostel release.
            </AppText>
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={Boolean(selected) && !confirmKind}
        title={selected?.studentName ?? t("Student Early Departure")}
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <View style={{ gap: spacing.md }}>
            <SurfaceGroup>
              <ListRow
                title={t("Verified Guardian")}
                subtitle={`${selected.guardianName ?? "Linked Guardian"} (${selected.relationshipType ?? "Guardian"}) • Consented ${new Date(selected.guardianConsentAt).toLocaleString()}`}
                showDivider
              />
              <ListRow
                title={t("Pickup Person")}
                subtitle={`${selected.pickupPersonName} • Reason: ${selected.reason}`}
                showDivider
              />
              <ListRow
                title="Pickup Authorization"
                trailing={
                  <StatusIndicator
                    label={
                      selected.authorizationValid === false
                        ? t("Authorization Revoked")
                        : t("Authorization Valid")
                    }
                    tone={selected.authorizationValid === false ? "error" : "success"}
                  />
                }
                showDivider={false}
              />
            </SurfaceGroup>

            {selected.authorizationValid === false ? (
              <SurfaceGroup style={{ padding: spacing.sm, gap: spacing.xs }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                  <AlertTriangle size={16} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
                  <AppText variant="bodyMedium" color={colors.error}>
                    HOLD: Guardian pickup authorization has been revoked or suspended.
                  </AppText>
                </View>
              </SurfaceGroup>
            ) : null}

            {selected.canReleaseByCurrentUser === false && selected.status === "REQUESTED" ? (
              <AppText variant="micro" color={colors.error}>
                Separation of duties: consenting guardian account cannot verify physical release.
              </AppText>
            ) : null}

            {selected.status === "REQUESTED" && canUpdate ? (
              <View style={{ gap: spacing.sm }}>
                <TextInputField
                  label="Rejection Reason (if denying handover)"
                  placeholder="Missing ID, expired authorization, or guardian mismatch"
                  value={rejectReason}
                  onChangeText={(txt) => {
                    setRejectReason(txt);
                    if (rejectError) setRejectError(null);
                  }}
                  error={rejectError ?? undefined}
                />
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Reject Request")}
                      variant="outline"
                      onPress={() => {
                        if (rejectReason.trim().length < 3) {
                          setRejectError("Enter at least 3 characters describing hold/rejection reason.");
                          return;
                        }
                        setRejectError(null);
                        setConfirmKind("REJECT");
                      }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Verify ID & Release")}
                      variant="primary"
                      disabled={
                        selected.authorizationValid === false ||
                        selected.canReleaseByCurrentUser === false
                      }
                      onPress={() => setConfirmKind("RELEASE")}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmKind && selected)}
        title={
          confirmKind === "RELEASE"
            ? "Confirm Identity & Student Release"
            : "Reject Student Pickup Request"
        }
        message={
          confirmKind === "RELEASE"
            ? `Confirm you inspected official ID for pickup person "${selected?.pickupPersonName ?? ""}" and authorized physical release of "${selected?.studentName ?? "student"}"?`
            : `Reject and hold early departure for "${selected?.studentName ?? "student"}"?`
        }
        confirmLabel={confirmKind === "RELEASE" ? t("Verify ID & Release") : t("Reject Request")}
        destructive={confirmKind === "REJECT"}
        busy={releaseMut.isPending || rejectMut.isPending}
        onCancel={() => setConfirmKind(null)}
        onConfirm={() => {
          if (!selected || !confirmKind) return;
          if (confirmKind === "RELEASE") {
            const key =
              lastReleaseKey.current?.id === selected.id
                ? lastReleaseKey.current.key
                : createIdempotencyKey("pickup-rel");
            lastReleaseKey.current = { id: selected.id, key };
            releaseMut.mutate({ pickupId: selected.id, idempotencyKey: key });
          } else {
            rejectMut.mutate({ pickupId: selected.id, reason: rejectReason.trim() });
          }
        }}
      />
    </AppScreen>
  );
}
