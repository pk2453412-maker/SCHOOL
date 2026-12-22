import React, { useMemo, useState } from "react";
import {
  Linking,
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Phone,
  ShieldCheck,
  UserCheck } from "lucide-react-native";
import {
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  AppInput,
  ErrorBanner,
  SearchBar,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  fetchTransportStaffApi,
  hasTransportPermission,
  upsertStaffVerificationApi,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

interface StaffRow {
  id: string;
  employeeCode: string;
  displayName: string;
  personalPhone?: string | null;
  staffRole: string;
  attendanceTodayStatus: string;
  onLeave: boolean;
  assignedVehicleNo?: string | null;
  verification?: {
    identityVerificationStatus: string;
    schoolVerificationStatus: string;
    trainingCompleted: boolean;
    dutyScheduleLabel?: string | null;
  } | null;
}

export default function TransportConductorsScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<StaffRow | null>(null);
  const [dutyLabel, setDutyLabel] = useState("");
  const [trainingDone, setTrainingDone] = useState(true);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-staff-directory", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportStaffApi(),
    enabled: Boolean(bootstrap),
  });

  const conductors = useMemo(() => {
    const all = (query.data?.staff ?? []) as StaffRow[];
    const list = all.filter((s) => s.staffRole === "CONDUCTOR");
    const q = search.trim().toLowerCase();
    return q ? list.filter((c) => c.displayName.toLowerCase().includes(q) || c.employeeCode.toLowerCase().includes(q)) : list;
  }, [query.data?.staff, search]);

  const canManageDrivers = hasTransportPermission(bootstrap, "transport.manage_drivers");

  const saveConductorRecord = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await upsertStaffVerificationApi({
        employeeId: selected.id,
        staffRole: "CONDUCTOR",
        dutyScheduleLabel: dutyLabel.trim() || null,
        trainingCompleted: trainingDone,
        operationalNotes: notes.trim() || null,
        verifyNow: canManageDrivers,
      });
      await query.refetch();
      setSelected(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ScreenHeader title={t("Conductors")} subtitle={`${conductors.length} attendants`} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search conductor by name or ID" />

        {query.isError ? (
          <ErrorBanner message={query.error?.message ?? "Unable to load conductors."} onRetry={() => void query.refetch()} />
        ) : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          conductors.map((c) => (
            <SurfaceGroup key={c.id} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <ShieldCheck size={16} color={colors.accent} />
                    <AppText variant="bodyMedium" color={colors.textPrimary}>
                      {c.displayName} ({c.employeeCode})
                    </AppText>
                  </View>
                  <AppText variant="micro" tone="secondary">
                    {`Vehicle: ${c.assignedVehicleNo ?? "Unassigned"} • Duty: ${c.verification?.dutyScheduleLabel ?? "Morning & Afternoon Shift"}`}
                  </AppText>
                </View>
                <TransportStatusBadge label={c.onLeave ? "ON LEAVE" : c.attendanceTodayStatus} status={c.onLeave ? "SUSPENDED" : "AVAILABLE"} isDark={isDark} />
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <TransportStatusBadge
                  label={c.verification?.schoolVerificationStatus ?? "PENDING"}
                  status={c.verification?.schoolVerificationStatus ?? "PENDING"}
                  isDark={isDark}
                />
                <TransportStatusBadge
                  label={c.verification?.trainingCompleted ? "Safeguarding Trained" : "Training Pending"}
                  tone={c.verification?.trainingCompleted ? "green" : "orange"}
                  isDark={isDark}
                />
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {c.personalPhone ? (
                  <AppButton
                    compact
                    variant="outline"
                    label={t("Call")}
                    icon={<Phone size={14} color={colors.accent} />}
                    onPress={() => void Linking.openURL(`tel:${c.personalPhone}`)}
                  />
                ) : null}
                {canManageDrivers ? (
                  <AppButton
                    compact
                    variant="secondary"
                    label="Update Duty & Training"
                    icon={<UserCheck size={14} color={colors.textPrimary} />}
                    onPress={() => {
                      setSelected(c);
                      setDutyLabel(c.verification?.dutyScheduleLabel ?? "Morning & Afternoon");
                      setTrainingDone(Boolean(c.verification?.trainingCompleted));
                    }}
                  />
                ) : null}
              </View>
            </SurfaceGroup>
          ))
        )}

        {!query.isLoading && conductors.length === 0 ? (
          <SurfaceGroup style={{ padding: spacing.lg }}>
            <AppText variant="meta" tone="secondary">
              No bus attendants or conductors found in HR active directory yet.
            </AppText>
          </SurfaceGroup>
        ) : null}
      </ScrollView>

      <BottomSheet visible={Boolean(selected)} title={`Conductor Duty • ${selected?.displayName ?? ""}`} onClose={() => setSelected(null)}>
        <View style={{ gap: spacing.md }}>
          <AppInput label="Duty Timings / Shift" value={dutyLabel} onChangeText={setDutyLabel} placeholder="06:45 - 15:30" />
          <AppButton
            variant={trainingDone ? "primary" : "outline"}
            label={trainingDone ? "Safeguarding Training Completed" : "Mark Training Completed"}
            onPress={() => setTrainingDone((p) => !p)}
          />
          <AppInput label="Operational Responsibility Notes" value={notes} onChangeText={setNotes} placeholder="Student attendance & guardian handover responsibility" />
          <AppButton variant="primary" loading={saving} label={t("Save")} onPress={() => void saveConductorRecord()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
