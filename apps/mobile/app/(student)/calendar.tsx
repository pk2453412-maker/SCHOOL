import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  EmptyState,
  ScheduleCalendar,
  TimetableSkeleton,
  Toast,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { readSafeOfflineCache, writeSafeOfflineCache } from "@/offline/safe-cache";
import { useAuthStore } from "@/stores/auth.store";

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

export default function StudentCalendarScreen() {
  const router = useRouter();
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

  const toAgenda = (
    items: TimetablePayload["slots"] | undefined,
  ) =>
    (items ?? []).map((slot) => ({
      id: slot.id,
      weekday: slot.weekday,
      startTime: slot.startTime,
      endTime: slot.endTime,
      title: slot.subjectName,
      subtitle: slot.teacherName,
      location: slot.classroomCode ? `Room ${slot.classroomCode}` : null,
      isHighlight: Boolean(slot.isSubstitute),
      badgeText: slot.isSubstitute ? "Substitute" : undefined,
    }));

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <AppHeader
          title={t("Timetable")}
          subtitle={[effectiveData?.className, effectiveData?.sectionName].filter(Boolean).join(" • ") || undefined}
          showBack
        />
      }
    >
      {offlineFallback && !query.data ? (
        <Toast
          message={`Cached schedule (${new Date(offlineFallback.storedAt).toLocaleTimeString()})`}
          tone="warning"
        />
      ) : null}

      {query.isLoading && !effectiveData ? (
        <TimetableSkeleton />
      ) : !effectiveData ? (
        <ApiQueryErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : effectiveData.slots.length === 0 && !effectiveData.weeklySlots?.length ? (
        <EmptyState title={t("No classes today")} />
      ) : (
        <ScheduleCalendar
          todayItems={toAgenda(effectiveData.slots)}
          weeklyItems={toAgenda(effectiveData.weeklySlots)}
          emptyDayLabel={t("No classes today")}
        />
      )}
    </AppScreen>
  );
}
