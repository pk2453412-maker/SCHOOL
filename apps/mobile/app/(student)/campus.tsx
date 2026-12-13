import React from "react";
import { Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const { colors } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["student-campus-overview", epoch],
    queryFn: () => mobileApi.get<StudentCampusPayload>(MOBILE_ENDPOINTS.studentCampus),
  });

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title="Library, Transport & Hostel" showBack />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={6} height={42} />
      ) : query.isError ? (
        <AppErrorState message="Could not load student campus services." onRetry={() => void query.refetch()} />
      ) : query.data ? (
        <View style={{ gap: 14 }}>
          <AppCard
            title="Issued Library Books"
            subtitle={query.data.library.memberId ? "Active library member" : "Library account inactive"}
          >
            {query.data.library.loans.length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>No books currently issued.</Text>
            ) : (
              query.data.library.loans.map((loan) => (
                <View key={loan.id} style={{ paddingVertical: 4 }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{loan.title}</Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    Barcode {loan.barcode} • Due {loan.dueAt} • {loan.status}
                  </Text>
                </View>
              ))
            )}
          </AppCard>

          <AppCard title="School Catalog Sample">
            {query.data.library.catalog.slice(0, 8).map((c) => (
              <Text key={c.id} style={{ fontSize: 13, color: colors.text }}>
                • {c.title} ({c.editionCount} editions)
              </Text>
            ))}
          </AppCard>

          <AppCard title="Assigned Transport Route">
            {query.data.transport ? (
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                  {query.data.transport.routeName} ({query.data.transport.routeCode})
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  Pickup: {query.data.transport.pickupTime ?? "Check school office"} • Drop:{" "}
                  {query.data.transport.dropTime ?? "Check school office"}
                </Text>
                {query.data.transport.recentTrips.map((tr) => (
                  <Text key={tr.id} style={{ fontSize: 12, color: colors.textSecondary }}>
                    {tr.tripDate} ({tr.direction}): {tr.status}
                  </Text>
                ))}
              </View>
            ) : (
              <AppEmptyState
                title="No transport allocation"
                description="Your verified student record does not have an active bus route allocation."
              />
            )}
          </AppCard>

          <AppCard title="Hostel Allocation">
            {query.data.hostel ? (
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                  {query.data.hostel.hostelName} — Room {query.data.hostel.roomNumber}, Bed{" "}
                  {query.data.hostel.bedCode}
                </Text>
                {query.data.hostel.leaveRequests.map((l) => (
                  <Text key={l.id} style={{ fontSize: 12, color: colors.textSecondary }}>
                    Leave ({l.status}): {l.reason}
                  </Text>
                ))}
              </View>
            ) : (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>No active hostel allocation.</Text>
            )}
          </AppCard>
        </View>
      ) : null}
    </AppScreen>
  );
}
