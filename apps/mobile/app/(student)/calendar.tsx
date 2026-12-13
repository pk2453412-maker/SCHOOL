import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { TimetableCard } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { readSafeOfflineCache, writeSafeOfflineCache } from "@/offline/safe-cache";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface TimetablePayload {
  date?: string;
  className?: string | null;
  sectionName?: string | null;
  slots: Array<{
    id: string;
    weekday?: number;
    subjectName: string;
    startTime: string;
    endTime: string;
    teacherName?: string | null;
    classroomCode?: string | null;
    isSubstitute?: boolean;
  }>;
  weeklySlots?: Array<{
    id: string;
    weekday: number;
    subjectName: string;
    startTime: string;
    endTime: string;
    teacherName?: string | null;
    classroomCode?: string | null;
    isSubstitute?: boolean;
  }>;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function StudentCalendarScreen() {
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [offlineFallback, setOfflineFallback] = useState<{
    data: TimetablePayload;
    storedAt: number;
  } | null>(null);

  const query = useQuery({
    queryKey: ["student-timetable", bootstrap?.school.id, epoch],
    queryFn: async () => {
      const data = await mobileApi.get<TimetablePayload>("/api/v1/school/self-service/student/timetable");
      if (bootstrap?.capabilities.mobilePolicy.offlineDraftsEnabled !== false) {
        void writeSafeOfflineCache({
          category: "timetable_non_sensitive",
          schoolId: bootstrap!.school.id,
          userId: bootstrap!.user.id,
          data,
        }).catch(() => null);
      }
      return data;
    },
    enabled: Boolean(bootstrap),
  });

  useEffect(() => {
    if (query.isError && bootstrap) {
      void readSafeOfflineCache<TimetablePayload>({
        category: "timetable_non_sensitive",
        schoolId: bootstrap.school.id,
        userId: bootstrap.user.id,
      }).then((cached) => {
        if (cached) setOfflineFallback(cached);
      });
    }
  }, [query.isError, bootstrap]);

  const effectiveData = query.data ?? offlineFallback?.data ?? null;

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <AppHeader
          title={t("Timetable")}
          subtitle={
            [effectiveData?.className, effectiveData?.sectionName].filter(Boolean).join(" • ") ||
            "Published academic schedule"
          }
        />
      }
    >
      {offlineFallback && !query.data ? (
        <Text style={{ fontSize: 12, color: colors.warning, fontWeight: "600" }}>
          Showing cached timetable from {new Date(offlineFallback.storedAt).toLocaleString()} (offline).
        </Text>
      ) : null}

      {query.isLoading && !effectiveData ? (
        <AppSkeleton lines={5} height={52} />
      ) : !effectiveData ? (
        <AppErrorState
          message={query.error instanceof Error ? query.error.message : "Could not load timetable."}
          onRetry={() => void query.refetch()}
        />
      ) : effectiveData.slots.length === 0 && !effectiveData.weeklySlots?.length ? (
        <AppEmptyState
          title="No published timetable periods"
          description="Published class schedules and substitutions appear here once activated by your school."
        />
      ) : (
        <View style={{ gap: 12 }}>
          <AppCard title="Today's Schedule">
            {effectiveData.slots.length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                No periods scheduled for today.
              </Text>
            ) : (
              <View style={{ gap: 8 }}>
                {effectiveData.slots.map((slot) => (
                  <TimetableCard
                    key={slot.id}
                    subjectName={slot.subjectName}
                    startTime={slot.startTime}
                    endTime={slot.endTime}
                    teacherName={slot.teacherName}
                    roomCode={slot.classroomCode}
                    isSubstitute={slot.isSubstitute}
                  />
                ))}
              </View>
            )}
          </AppCard>

          {effectiveData.weeklySlots && effectiveData.weeklySlots.length > 0 ? (
            <AppCard title="Weekly Overview">
              <View style={{ gap: 8 }}>
                {effectiveData.weeklySlots.map((slot) => (
                  <TimetableCard
                    key={slot.id}
                    subjectName={`${WEEKDAYS[slot.weekday] ?? "Day"} • ${slot.subjectName}`}
                    startTime={slot.startTime}
                    endTime={slot.endTime}
                    teacherName={slot.teacherName}
                    roomCode={slot.classroomCode}
                    isSubstitute={slot.isSubstitute}
                  />
                ))}
              </View>
            </AppCard>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
