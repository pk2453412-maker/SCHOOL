import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Bus, Home } from "lucide-react-native";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentTransportHostelScreen() {
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const childrenList = bootstrap?.workspaces.identities.children ?? [];

  const query = useQuery({
    queryKey: ["parent-transport-hostel", selectedChildId, epoch],
    queryFn: ({ signal }) =>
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
      }>(buildQueryPath(MOBILE_ENDPOINTS.dashboard("parent"), { studentId: selectedChildId }), { signal }),
    enabled: Boolean(selectedChildId),
  });

  const th = query.data?.transportHostel;

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title="Transport & Hostel" showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !th?.transport && !th?.hostel ? (
        <EmptyState title="No transport or hostel allocation" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {th.transport ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Transport" />
              <SurfaceGroup>
                <ListRow
                  title={th.transport.routeName}
                  subtitle={`${th.transport.serviceMode} · ${th.transport.latestTripEvent ?? "No boarding scan yet"}`}
                  leading={<Bus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    <StatusIndicator
                      label={th.transport.latestTripStatus ?? "Scheduled"}
                      tone={th.transport.liveLocation.available ? "success" : "info"}
                      showIcon={false}
                    />
                  }
                  showDivider={Boolean(th.transport.liveLocation.reason || th.transport.liveLocation.available)}
                />
                {th.transport.liveLocation.available ? (
                  <ListRow
                    title="Vehicle location"
                    subtitle={`Updated ${th.transport.liveLocation.freshnessSeconds ?? 0}s ago`}
                    showDivider={false}
                  />
                ) : th.transport.liveLocation.reason ? (
                  <ListRow
                    title="Vehicle telemetry"
                    subtitle={th.transport.liveLocation.reason}
                    showDivider={false}
                  />
                ) : null}
              </SurfaceGroup>
            </View>
          ) : null}

          {th.hostel ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Hostel" />
              <SurfaceGroup>
                <ListRow
                  title={th.hostel.hostelName}
                  subtitle={`Room ${th.hostel.roomNumber} · Bed ${th.hostel.bedCode}`}
                  leading={<Home size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showDivider={false}
                />
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
