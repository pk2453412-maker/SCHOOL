import React from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

export default function TeacherMeetingsScreen() {
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["teacher-meetings", epoch],
    queryFn: () =>
      mobileApi.get<{
        bookings?: Array<{
          id: string;
          parentName?: string;
          studentName?: string;
          startsAt: string;
          status: string;
          parentNote?: string | null;
        }>;
      }>("/api/v1/school/self-service/teacher/meetings"),
  });

  const decide = useMutation({
    mutationFn: (p: { bookingId: string; status: "CONFIRMED" | "DECLINED" | "COMPLETED" }) =>
      mobileApi.patch("/api/v1/school/self-service/teacher/meetings", p),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["teacher-meetings"] }),
  });

  const bookings = query.data?.bookings ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title="Parent meetings" showBack />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : bookings.length === 0 ? (
        <EmptyState title="No meeting requests" />
      ) : (
        <SurfaceGroup>
          {bookings.map((b, idx) => (
            <View key={b.id}>
              <ListRow
                title={b.studentName ?? "Guardian request"}
                subtitle={[
                  b.parentName,
                  new Date(b.startsAt).toLocaleString(),
                  b.parentNote,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={b.status}
                    tone={
                      b.status === "CONFIRMED" || b.status === "COMPLETED"
                        ? "success"
                        : b.status === "DECLINED"
                          ? "error"
                          : "warning"
                    }
                    showIcon={false}
                  />
                }
                showDivider={idx < bookings.length - 1 || b.status === "PENDING" || b.status === "CONFIRMED"}
              />
              {b.status === "PENDING" ? (
                <View style={{ flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                  <View style={{ flex: 1 }}>
                    <SecondaryButton
                      label="Decline"
                      compact
                      onPress={() => decide.mutate({ bookingId: b.id, status: "DECLINED" })}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton
                      label="Confirm"
                      compact
                      onPress={() => decide.mutate({ bookingId: b.id, status: "CONFIRMED" })}
                    />
                  </View>
                </View>
              ) : b.status === "CONFIRMED" ? (
                <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                  <SecondaryButton
                    label="Mark completed"
                    compact
                    onPress={() => decide.mutate({ bookingId: b.id, status: "COMPLETED" })}
                  />
                </View>
              ) : null}
            </View>
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
