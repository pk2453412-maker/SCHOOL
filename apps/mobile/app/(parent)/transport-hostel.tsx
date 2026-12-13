import React from "react";
import { Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ParentTransportHostelScreen() {
  const { colors } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const childrenList = bootstrap?.workspaces.identities.children ?? [];

  const query = useQuery({
    queryKey: ["parent-transport-hostel", selectedChildId, epoch],
    queryFn: () =>
      mobileApi.get<{
        transportHostel: {
          transport: {
            routeName: string;
            serviceMode: string;
            latestTripStatus: string | null;
            latestTripEvent: string | null;
            liveLocation: {
              available: boolean;
              reason?: string;
              recordedAt?: string;
              freshnessSeconds?: number;
            };
          } | null;
          hostel: { hostelName: string; roomNumber: string; bedCode: string } | null;
        } | null;
      }>(buildQueryPath(MOBILE_ENDPOINTS.dashboard("parent"), { studentId: selectedChildId })),
    enabled: Boolean(selectedChildId),
  });

  const th = query.data?.transportHostel;

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title="Transport & Hostel" showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {query.isLoading ? (
        <AppSkeleton lines={4} height={42} />
      ) : query.isError ? (
        <AppErrorState message="Could not load transport and hostel allocation." />
      ) : !th?.transport && !th?.hostel ? (
        <AppEmptyState
          title="No transport or hostel enrollment"
          description="No active school bus route or residential hostel allocation was found for this child."
        />
      ) : (
        <View style={{ gap: 14 }}>
          {th.transport ? (
            <AppCard title={`Route: ${th.transport.routeName}`} subtitle={th.transport.serviceMode}>
              <Text style={{ fontSize: 13, color: colors.text }}>
                Trip Status: {th.transport.latestTripStatus ?? "Scheduled"}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                Latest Event: {th.transport.latestTripEvent ?? "No boarding or drop scan yet"}
              </Text>
              <Text style={{ fontSize: 12, color: th.transport.liveLocation.available ? colors.success : colors.textSecondary }}>
                {th.transport.liveLocation.available
                  ? `Active vehicle telemetry updated ${th.transport.liveLocation.freshnessSeconds ?? 0}s ago`
                  : th.transport.liveLocation.reason ??
                    "Live bus GPS requires an active approved vehicle tracking feed. Student phones are never tracked."}
              </Text>
            </AppCard>
          ) : null}

          {th.hostel ? (
            <AppCard title={`Hostel: ${th.hostel.hostelName}`}>
              <Text style={{ fontSize: 14, color: colors.text, fontWeight: "600" }}>
                Room {th.hostel.roomNumber} • Bed {th.hostel.bedCode}
              </Text>
            </AppCard>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
