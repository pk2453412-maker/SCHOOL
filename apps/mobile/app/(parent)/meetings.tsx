import React, { useState } from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ParentMeetingsScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];

  const query = useQuery({
    queryKey: ["parent-meetings", selectedChildId, epoch],
    queryFn: () =>
      mobileApi.get<{
        availableSlots?: Array<{
          id: string;
          teacherName: string;
          subjectName?: string | null;
          startsAt: string;
        }>;
        bookings?: Array<{
          id: string;
          teacherName: string;
          startsAt: string;
          status: string;
        }>;
      }>(buildQueryPath("/api/v1/school/self-service/parent/meetings", { studentId: selectedChildId })),
    enabled: Boolean(selectedChildId),
  });

  const bookSlot = useMutation({
    mutationFn: (slotId: string) =>
      mobileApi.post("/api/v1/school/self-service/parent/meetings", {
        slotId,
        studentId: selectedChildId,
        parentNote: note.trim() || undefined,
      }),
    onSuccess: () => {
      setNote("");
      setNotice("Meeting request submitted to teacher.");
      void queryClient.invalidateQueries({ queryKey: ["parent-meetings"] });
    },
    onError: (err) => setNotice(err instanceof MobileApiError ? err.message : "Booking failed."),
  });

  const cancelBooking = useMutation({
    mutationFn: (bookingId: string) =>
      mobileApi.del(`/api/v1/school/self-service/parent/meetings/${bookingId}`, {}),
    onSuccess: () => {
      setNotice("Meeting booking cancelled.");
      void queryClient.invalidateQueries({ queryKey: ["parent-meetings"] });
    },
  });

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title="Parent-Teacher Meetings" showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {notice ? (
        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accent }}>{notice}</Text>
      ) : null}

      <AppInput
        label="Discussion Note for Teacher (Optional)"
        value={note}
        onChangeText={setNote}
        placeholder="e.g., Mathematics progress check"
      />

      {query.isLoading ? (
        <AppSkeleton lines={4} height={44} />
      ) : query.isError ? (
        <AppErrorState message="Could not load parent-teacher meeting schedule." />
      ) : (
        <View style={{ gap: 14 }}>
          <AppCard title="Available Teacher Slots">
            {!(query.data?.availableSlots?.length ?? 0) ? (
              <AppEmptyState
                title="No open slots right now"
                description="Teachers publish available parent conference windows here when open for booking."
              />
            ) : (
              query.data!.availableSlots!.map((slot) => (
                <AppCard
                  key={slot.id}
                  title={slot.teacherName}
                  subtitle={`${slot.subjectName ?? "Class Advisor"} • ${new Date(slot.startsAt).toLocaleString()}`}
                >
                  <AppButton
                    label="Request This Time"
                    variant="secondary"
                    loading={bookSlot.isPending}
                    onPress={() => bookSlot.mutate(slot.id)}
                  />
                </AppCard>
              ))
            )}
          </AppCard>

          <AppCard title="Your Scheduled Meetings">
            {!(query.data?.bookings?.length ?? 0) ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                No parent-teacher meeting bookings recorded.
              </Text>
            ) : (
              query.data!.bookings!.map((b) => (
                <AppCard
                  key={b.id}
                  title={b.teacherName}
                  subtitle={`${new Date(b.startsAt).toLocaleString()} • ${b.status}`}
                >
                  {b.status === "PENDING" || b.status === "CONFIRMED" ? (
                    <AppButton
                      label="Cancel Booking"
                      variant="outline"
                      onPress={() => cancelBooking.mutate(b.id)}
                    />
                  ) : null}
                </AppCard>
              ))
            )}
          </AppCard>
        </View>
      )}
    </AppScreen>
  );
}
