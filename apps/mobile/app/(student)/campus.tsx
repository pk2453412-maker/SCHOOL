import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { BookMarked, Bus, Home } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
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

interface StudentCampusPayload {
  library: {
    memberId: string | null;
    loans: Array<{ id: string; title: string; barcode: string; dueAt: string; status: string }>;
    reservations: Array<{ id: string; title: string; status: string }>;
    catalog: Array<{ id: string; title: string; editionCount: number }>;
  };
  transport: {
    routeName: string;
    routeCode: string;
    serviceMode: string;
    pickupTime: string | null;
    dropTime: string | null;
    recentTrips: Array<{ id: string; tripDate: string; direction: string; status: string }>;
  } | null;
  hostel: {
    hostelName: string;
    roomNumber: string;
    bedCode: string;
    leaveRequests: Array<{
      id: string;
      reason: string;
      status: string;
      departureAt: string;
      returnBy: string;
    }>;
  } | null;
}

export default function StudentCampusServicesScreen() {
  const { colors, spacing } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["student-campus-overview", epoch],
    queryFn: () => mobileApi.get<StudentCampusPayload>(MOBILE_ENDPOINTS.studentCampus),
  });

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title="Campus Services" showBack />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={6} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Issued books" />
            {query.data.library.loans.length === 0 ? (
              <EmptyState title="No issued library books" />
            ) : (
              <SurfaceGroup>
                {query.data.library.loans.map((loan, idx) => (
                  <ListRow
                    key={loan.id}
                    title={loan.title}
                    subtitle={`Due ${loan.dueAt} · ${loan.barcode}`}
                    leading={<BookMarked size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={loan.status} tone="info" showIcon={false} />}
                    showDivider={idx < query.data.library.loans.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          {query.data.library.catalog.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Catalog" />
              <SurfaceGroup>
                {query.data.library.catalog.slice(0, 6).map((c, idx, arr) => (
                  <ListRow
                    key={c.id}
                    title={c.title}
                    subtitle={`${c.editionCount} editions`}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Transport" />
            {query.data.transport ? (
              <SurfaceGroup>
                <ListRow
                  title={`${query.data.transport.routeName} (${query.data.transport.routeCode})`}
                  subtitle={`Pickup ${query.data.transport.pickupTime ?? "–"} · Drop ${query.data.transport.dropTime ?? "–"}`}
                  leading={<Bus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showDivider={query.data.transport.recentTrips.length > 0}
                />
                {query.data.transport.recentTrips.map((tr, idx, arr) => (
                  <ListRow
                    key={tr.id}
                    title={`${tr.tripDate} · ${tr.direction}`}
                    trailing={<StatusIndicator label={tr.status} tone="neutral" showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            ) : (
              <EmptyState title="No transport allocation" />
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Hostel" />
            {query.data.hostel ? (
              <SurfaceGroup>
                <ListRow
                  title={query.data.hostel.hostelName}
                  subtitle={`Room ${query.data.hostel.roomNumber} · Bed ${query.data.hostel.bedCode}`}
                  leading={<Home size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showDivider={query.data.hostel.leaveRequests.length > 0}
                />
                {query.data.hostel.leaveRequests.map((l, idx, arr) => (
                  <ListRow
                    key={l.id}
                    title={l.reason}
                    trailing={<StatusIndicator label={l.status} tone="info" showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            ) : (
              <EmptyState title="No hostel allocation" />
            )}
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}
