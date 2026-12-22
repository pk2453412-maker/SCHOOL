import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, UserCheck } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SearchInput,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import type {
  TransportCrewMember,
  TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportDriversScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "DRIVER" | "ATTENDANT" | "LEAVE_OR_DOC">("ALL");
  const [selectedCrew, setSelectedCrew] = useState<TransportCrewMember | null>(null);

  const dashboardQ = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<TransportManagerDashboardPayload>(
        MOBILE_ENDPOINTS.dashboard("transport-manager"),
        { signal },
      ),
  });

  const crew = useMemo(() => dashboardQ.data?.crew ?? [], [dashboardQ.data?.crew]);
  const trips = useMemo(() => dashboardQ.data?.trips ?? [], [dashboardQ.data?.trips]);

  const filteredCrew = useMemo(() => {
    const q = search.trim().toLowerCase();
    return crew.filter((c) => {
      if (roleFilter === "DRIVER" && c.roleTag !== "DRIVER") return false;
      if (roleFilter === "ATTENDANT" && c.roleTag !== "ATTENDANT") return false;
      if (
        roleFilter === "LEAVE_OR_DOC" &&
        !c.onApprovedLeave &&
        !c.documents.some((d) => d.isExpiringSoon)
      ) {
        return false;
      }
      if (!q) return true;
      return c.displayName.toLowerCase().includes(q) || c.employeeCode.toLowerCase().includes(q);
    });
  }, [crew, roleFilter, search]);

  const selectedCrewTrips = selectedCrew
    ? trips.filter(
        (tr) => tr.driverEmployeeId === selectedCrew.id || tr.attendantEmployeeId === selectedCrew.id,
      )
    : [];

  return (
    <AppScreen
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <ScreenHeader
          title={t("Drivers & Attendants")}
          showBack
          subtitle="Shared HR Employee roster (no confidential bank/salary fields)"
        />
      }
    >
      <SearchInput value={search} onChangeText={setSearch} placeholder="Search name or employee code" />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        <FilterChip label="All" selected={roleFilter === "ALL"} onPress={() => setRoleFilter("ALL")} />
        <FilterChip label="Drivers" selected={roleFilter === "DRIVER"} onPress={() => setRoleFilter("DRIVER")} />
        <FilterChip label="Attendants" selected={roleFilter === "ATTENDANT"} onPress={() => setRoleFilter("ATTENDANT")} />
        <FilterChip label="Leave / Licence Alerts" selected={roleFilter === "LEAVE_OR_DOC"} onPress={() => setRoleFilter("LEAVE_OR_DOC")} />
      </ScrollView>

      {dashboardQ.isLoading && !dashboardQ.data ? (
        <ListSkeleton rows={4} />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : filteredCrew.length === 0 ? (
        <EmptyState title="No transport crew records in scope" />
      ) : (
        <SurfaceGroup>
          {filteredCrew.map((member, idx) => {
            const expDocCount = member.documents.filter((d) => d.isExpiringSoon).length;
            return (
              <ListRow
                key={member.id}
                title={`${member.displayName} (${member.employeeCode})`}
                subtitle={`${member.roleTag} • Attendance: ${member.attendanceToday}${member.onApprovedLeave ? " • ON APPROVED LEAVE" : ""}${expDocCount ? ` • ${expDocCount} doc alert` : ""}`}
                leading={<UserCheck size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={member.onApprovedLeave ? "ON LEAVE" : member.roleTag}
                    tone={member.onApprovedLeave ? "error" : "success"}
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < filteredCrew.length - 1}
                onPress={() => setSelectedCrew(member)}
              />
            );
          })}
        </SurfaceGroup>
      )}

      <BottomSheet
        visible={Boolean(selectedCrew)}
        title={selectedCrew ? `${selectedCrew.displayName} (${selectedCrew.employeeCode})` : ""}
        onClose={() => setSelectedCrew(null)}
      >
        {selectedCrew ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="bodyMedium">
              Role: {selectedCrew.roleTag} {selectedCrew.designation ? `• ${selectedCrew.designation}` : ""}
            </AppText>
            <AppText variant="micro" tone="secondary">
              Work Contact: {selectedCrew.contactPhone ?? "Protected / Not Listed"} • Today Attendance: {selectedCrew.attendanceToday}
            </AppText>

            <SectionHeader title="Driver / Employee Compliance Documents" />
            {selectedCrew.documents.length === 0 ? (
              <EmptyState title="No compliance documents linked in HR profile" />
            ) : (
              selectedCrew.documents.map((d) => (
                <View key={d.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                  <ShieldCheck size={14} color={d.isExpiringSoon ? colors.warning : colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                  <AppText variant="micro" style={{ flex: 1 }}>
                    {d.title} ({d.category}) • {d.verificationStatus}
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {d.expiresAt ?? "—"}
                  </AppText>
                </View>
              ))
            )}

            <SectionHeader title={`Assigned Trips (${selectedCrewTrips.length})`} />
            {selectedCrewTrips.slice(0, 8).map((tr) => (
              <AppText key={tr.id} variant="micro" tone="secondary">
                {tr.tripDate} • {tr.direction} • {tr.status}
              </AppText>
            ))}
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
