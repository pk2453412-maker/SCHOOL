import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentMeetingsScreen() {
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];

  const query = useQuery({
    queryKey: ["parent-meetings", selectedChildId, epoch],
    queryFn: ({ signal }) =>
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
      }>(buildQueryPath("/api/v1/school/self-service/parent/meetings", { studentId: selectedChildId }), { signal }),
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
      setNotice("Meeting requested.");
      void queryClient.invalidateQueries({ queryKey: ["parent-meetings"] });
    },
    onError: (err) => setNotice(err instanceof MobileApiError ? err.message : "Booking failed."),
  });

  const cancelBooking = useMutation({
    mutationFn: (bookingId: string) =>
      mobileApi.del(`/api/v1/school/self-service/parent/meetings/${bookingId}`, {}),
    onSuccess: () => {
      setNotice("Booking cancelled.");
      void queryClient.invalidateQueries({ queryKey: ["parent-meetings"] });
    },
  });

  const slots = query.data?.availableSlots ?? [];
  const bookings = query.data?.bookings ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title="Parent-Teacher Meetings" showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      <Toast message={notice} tone="info" onDismiss={() => setNotice(null)} />

      <TextInputField
        label="Discussion note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Topic to discuss"
      />

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Available slots" />
            {slots.length === 0 ? (
              <EmptyState title="No open PTM slots right now" />
            ) : (
              <SurfaceGroup>
                {slots.map((slot, idx) => (
                  <ListRow
                    key={slot.id}
                    title={slot.teacherName}
                    subtitle={`${slot.subjectName ?? "Advisor"} · ${new Date(slot.startsAt).toLocaleString()}`}
                    trailing={
                      <SecondaryButton
                        label="Book"
                        compact
                        loading={bookSlot.isPending}
                        onPress={() => bookSlot.mutate(slot.id)}
                      />
                    }
                    showDivider={idx < slots.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Scheduled" />
            {bookings.length === 0 ? (
              <EmptyState title="No bookings yet" />
            ) : (
              <SurfaceGroup>
                {bookings.map((b, idx) => (
                  <ListRow
                    key={b.id}
                    title={b.teacherName}
                    subtitle={new Date(b.startsAt).toLocaleString()}
                    trailing={
                      b.status === "PENDING" || b.status === "CONFIRMED" ? (
                        <SecondaryButton
                          label="Cancel"
                          compact
                          onPress={() => cancelBooking.mutate(b.id)}
                        />
                      ) : (
                        <StatusIndicator label={b.status} tone="neutral" showIcon={false} />
                      )
                    }
                    showDivider={idx < bookings.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
