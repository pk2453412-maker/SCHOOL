import React, { useState } from "react";
import {
  Linking,
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { CalendarClock,
  Phone,
  UserPlus } from "lucide-react-native";
import {
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  FilterChip,
  MetricTile,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  AppInput,
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  createSubstitutionApi,
  fetchTransportStaffApi,
  hasTransportPermission,
  invalidateTransportManager,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";

interface StaffAttendanceRow {
  id: string;
  employeeCode: string;
  displayName: string;
  personalPhone?: string | null;
  staffRole: string;
  attendanceTodayStatus: string;
  lateMinutes: number;
  onLeave: boolean;
  leaveUntil?: string | null;
  assignedVehicleNo?: string | null;
}

export default function TransportDriverAttendanceScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [subOpen, setSubOpen] = useState(false);
  const [absentEmpId, setAbsentEmpId] = useState("");
  const [replacementEmpId, setReplacementEmpId] = useState("");
  const [tripId, setTripId] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const staffQuery = useQuery({
    queryKey: ["transport-staff-directory", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportStaffApi(),
    enabled: Boolean(bootstrap),
  });

  const dashQuery = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const staff = (staffQuery.data?.staff ?? []) as StaffAttendanceRow[];
  const substitutions = (staffQuery.data?.substitutions ?? []) as Array<Record<string, unknown>>;
  const presentCount = staff.filter((s) => s.attendanceTodayStatus === "PRESENT").length;
  const leaveCount = staff.filter((s) => s.onLeave).length;
  const lateCount = staff.filter((s) => s.lateMinutes > 0).length;
  const missingCount = staff.filter((s) => s.attendanceTodayStatus === "NOT_MARKED").length;
  const canManageDrivers = hasTransportPermission(bootstrap, "transport.manage_drivers");

  const submitSubstitution = async () => {
    setSaving(true);
    setError(null);
    try {
      await createSubstitutionApi({
        changeType: "SUBSTITUTE_DRIVER",
        reasonCode: "LEAVE",
        originalEmployeeId: absentEmpId || null,
        replacementEmployeeId: replacementEmpId,
        tripId: tripId || null,
        effectiveDate: new Date().toISOString().slice(0, 10),
        remarks: remarks.trim() || "Uncovered duty substitute assigned via attendance center",
      });
      await staffQuery.refetch();
      invalidateTransportManager(queryClient);
      setSubOpen(false);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Driver & Conductor Attendance")}
        subtitle="Synchronized with HR Employee Attendance"
        rightAction={
          canManageDrivers ? (
            <AppButton
              compact
              variant="primary"
              label={t("Replacement Driver")}
              icon={<UserPlus size={14} color="#FFFFFF" />}
              onPress={() => setSubOpen(true)}
            />
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={staffQuery.isRefetching} onRefresh={() => void staffQuery.refetch()} />}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          <View style={{ flex: 1, minWidth: 120 }}><MetricTile label="Present" value={presentCount} tone="success" /></View>
          <View style={{ flex: 1, minWidth: 120 }}><MetricTile label="On Leave" value={leaveCount} tone="warning" /></View>
          <View style={{ flex: 1, minWidth: 120 }}><MetricTile label="Late" value={lateCount} tone="warning" /></View>
          <View style={{ flex: 1, minWidth: 120 }}><MetricTile label="Missing" value={missingCount} tone="error" /></View>
        </View>

        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {staffQuery.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          staff.map((emp) => (
            <SurfaceGroup key={emp.id} style={{ padding: spacing.md, gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMedium" color={colors.textPrimary}>
                    {emp.displayName} ({emp.staffRole})
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {emp.assignedVehicleNo ? `Assigned: ${emp.assignedVehicleNo}` : "Standby pool"}
                    {emp.lateMinutes > 0 ? ` • Late ${emp.lateMinutes}m` : ""}
                  </AppText>
                </View>
                <TransportStatusBadge
                  label={emp.onLeave ? "ON LEAVE" : emp.attendanceTodayStatus}
                  status={emp.onLeave || emp.attendanceTodayStatus === "ABSENT" ? "CRITICAL" : emp.attendanceTodayStatus === "PRESENT" ? "AVAILABLE" : "PENDING"}
                  isDark={isDark}
                />
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {emp.personalPhone ? (
                  <AppButton
                    compact
                    variant="outline"
                    label={t("Call")}
                    icon={<Phone size={14} color={colors.accent} />}
                    onPress={() => void Linking.openURL(`tel:${emp.personalPhone}`)}
                  />
                ) : null}
                {(emp.onLeave || emp.attendanceTodayStatus === "ABSENT") && canManageDrivers ? (
                  <AppButton
                    compact
                    variant="primary"
                    label={t("Replacement Driver")}
                    icon={<CalendarClock size={14} color="#FFFFFF" />}
                    onPress={() => {
                      setAbsentEmpId(emp.id);
                      setSubOpen(true);
                    }}
                  />
                ) : null}
              </View>
            </SurfaceGroup>
          ))
        )}

        {substitutions.length > 0 ? (
          <SurfaceGroup style={{ padding: spacing.md, gap: 6 }}>
            <AppText variant="bodyMedium" color={colors.textPrimary}>
              Active Substitutions ({substitutions.length})
            </AppText>
            {substitutions.slice(0, 5).map((sub) => (
              <AppText key={String(sub.id)} variant="micro" tone="secondary">
                • {String(sub.changeType)} ({String(sub.reasonCode)}) — {String(sub.status)}
              </AppText>
            ))}
          </SurfaceGroup>
        ) : null}
      </ScrollView>

      <BottomSheet visible={subOpen} title={t("Replacement Driver")} onClose={() => setSubOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <AppText variant="micro" tone="secondary">Select Available Standby Driver / Replacement:</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {staff
              .filter((s) => !s.onLeave && s.id !== absentEmpId)
              .map((s) => (
                <FilterChip
                  key={s.id}
                  label={`${s.displayName} (${s.staffRole})`}
                  selected={replacementEmpId === s.id}
                  onPress={() => setReplacementEmpId(s.id)}
                />
              ))}
          </View>
          <AppText variant="micro" tone="secondary">Target Scheduled Trip (Optional):</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(dashQuery.data?.trips ?? []).map((tr) => (
              <FilterChip key={tr.id} label={`${tr.direction} ${tr.tripDate}`} selected={tripId === tr.id} onPress={() => setTripId(tr.id)} />
            ))}
          </View>
          <AppInput label="Substitution Remarks" value={remarks} onChangeText={setRemarks} placeholder="Coverage reason and shift confirmation" />
          <AppButton variant="primary" loading={saving} disabled={!replacementEmpId} label="Confirm Substitute Assignment" onPress={() => void submitSubstitution()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
