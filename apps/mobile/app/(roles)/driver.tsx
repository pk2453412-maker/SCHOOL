import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Bus } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { RoleWorkspaceShell } from "@/components/workspace/RoleWorkspaceShell";
import {
  ApiQueryErrorState,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { TARGET_12_ROLE_REGISTRY } from "@/features/workspace/role-registry";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface DriverTripRow {
  id: string;
  direction?: string;
  status: string;
  tripDate?: string;
  scheduledDepartAt?: string | null;
}

export default function DriverRoleShellScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? "");
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const tripsQ = useQuery({
    queryKey: ["role-shell-driver-trips", schoolId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ trips?: DriverTripRow[] }>("/api/v1/school/transport/trips?limit=15", {
        signal,
      }),
  });

  const trips = tripsQ.data?.trips ?? [];

  return (
    <RoleWorkspaceShell
      spec={TARGET_12_ROLE_REGISTRY.TRANSPORT_DRIVER}
      refreshing={tripsQ.isRefetching}
      onRefresh={() => void tripsQ.refetch()}
    >
      {tripsQ.isLoading && !tripsQ.data ? (
        <DashboardSkeleton />
      ) : tripsQ.isError ? (
        <ApiQueryErrorState error={tripsQ.error} onRetry={() => void tripsQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={language === "hi" ? "आज की यात्राएँ" : "Assigned Trips"} />
          {trips.length === 0 ? (
            <EmptyState
              title={language === "hi" ? "आज कोई यात्रा निर्धारित नहीं है" : "No trips assigned today"}
            />
          ) : (
            <SurfaceGroup>
              {trips.map((trip, idx, arr) => (
                <ListRow
                  key={trip.id}
                  leading={<Bus size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={`${trip.direction ?? "TRIP"} · ${trip.tripDate?.slice(0, 10) ?? ""}`}
                  subtitle={trip.scheduledDepartAt ? trip.scheduledDepartAt.slice(11, 16) : undefined}
                  trailing={
                    <StatusIndicator
                      label={trip.status.replace(/_/g, " ")}
                      tone={
                        trip.status === "COMPLETED"
                          ? "success"
                          : trip.status === "IN_PROGRESS"
                            ? "warning"
                            : "info"
                      }
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      )}
    </RoleWorkspaceShell>
  );
}
