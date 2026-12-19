import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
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
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface TeacherMeetingBooking {
  id: string;
  title: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  location: string | null;
  studentName: string;
  guardianName: string;
  status: string;
  teacherNotes: string | null;
  guardianNotes: string | null;
}

export default function TeacherMeetingsScreen() {
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const query = useQuery({
    queryKey: ["teacher-meetings", epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ bookings?: TeacherMeetingBooking[] }>(MOBILE_ENDPOINTS.teacherMeetings, {
        signal,
      }),
  });

  const decide = useMutation({
    mutationFn: (p: {
      bookingId: string;
      status: "CONFIRMED" | "CANCELLED_BY_TEACHER" | "COMPLETED";
    }) => mobileApi.patch(MOBILE_ENDPOINTS.teacherMeetings, p),
    onSuccess: () => {
      setToast({ text: t("Meeting status updated."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-meetings"] });
      void qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
      void qc.invalidateQueries({ queryKey: ["teacher-tasks"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const bookings = query.data?.bookings ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Parent-Teacher Meetings")} showBack />}
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : bookings.length === 0 ? (
        <EmptyState title={t("No meeting requests")} />
      ) : (
        <SurfaceGroup>
          {bookings.map((b, idx, arr) => (
            <View key={b.id}>
              <ListRow
                title={`${b.studentName} · ${b.title}`}
                subtitle={[
                  b.guardianName,
                  `${b.meetingDate} (${b.startTime.slice(11, 16)}–${b.endTime.slice(11, 16)})`,
                  b.location,
                  b.guardianNotes,
                  b.teacherNotes ? `${t("Notes")}: ${b.teacherNotes}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={b.status.replace(/_/g, " ")}
                    tone={
                      b.status === "CONFIRMED" || b.status === "COMPLETED"
                        ? "success"
                        : b.status.startsWith("CANCELLED")
                          ? "error"
                          : "warning"
                    }
                    showIcon={false}
                  />
                }
                showDivider={false}
              />
              {b.status === "PENDING" || b.status === "CONFIRMED" ? (
                <View style={{ flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: idx < arr.length - 1 ? 1 : 0 }}>
                  {b.status === "PENDING" ? (
                    <View style={{ flex: 1 }}>
                      <PrimaryButton
                        label={t("Confirm")}
                        compact
                        disabled={decide.isPending}
                        onPress={() => decide.mutate({ bookingId: b.id, status: "CONFIRMED" })}
                      />
                    </View>
                  ) : (
                    <View style={{ flex: 1 }}>
                      <PrimaryButton
                        label={t("Mark Completed")}
                        compact
                        disabled={decide.isPending}
                        onPress={() => decide.mutate({ bookingId: b.id, status: "COMPLETED" })}
                      />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <SecondaryButton
                      label={t("Cancel")}
                      compact
                      disabled={decide.isPending}
                      onPress={() => decide.mutate({ bookingId: b.id, status: "CANCELLED_BY_TEACHER" })}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
