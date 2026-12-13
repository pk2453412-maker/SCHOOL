import React from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function TeacherMeetingsScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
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
      header={<AppHeader title="Parent Meeting Inbox" showBack />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={46} />
      ) : query.isError ? (
        <AppErrorState message="Could not load parent meeting inbox." onRetry={() => void query.refetch()} />
      ) : bookings.length === 0 ? (
        <AppEmptyState
          title="No meeting bookings"
          description="Parent-teacher meeting requests from verified guardians will appear here."
        />
      ) : (
        bookings.map((b) => (
          <AppCard
            key={b.id}
            title={b.studentName ?? "Guardian Request"}
            subtitle={`${b.parentName ?? "Parent"} • ${new Date(b.startsAt).toLocaleString()} • ${b.status}`}
          >
            {b.parentNote ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>Note: {b.parentNote}</Text>
            ) : null}
            {b.status === "PENDING" ? (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Decline"
                    variant="outline"
                    onPress={() => decide.mutate({ bookingId: b.id, status: "DECLINED" })}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Confirm"
                    onPress={() => decide.mutate({ bookingId: b.id, status: "CONFIRMED" })}
                  />
                </View>
              </View>
            ) : b.status === "CONFIRMED" ? (
              <AppButton
                label="Mark Completed"
                variant="secondary"
                onPress={() => decide.mutate({ bookingId: b.id, status: "COMPLETED" })}
              />
            ) : null}
          </AppCard>
        ))
      )}
    </AppScreen>
  );
}
