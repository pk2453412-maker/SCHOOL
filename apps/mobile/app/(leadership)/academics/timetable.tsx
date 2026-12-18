import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { TimetableCard } from "@/components/cards/domain-cards";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  EmptyState,
  FilterChip,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface DailyTimetableRes {
  dateIso: string;
  weekday: number;
  slots: Array<{
    id: string;
    version_id: string;
    start_time: string;
    end_time: string;
    subject_name: string;
    class_name: string;
    section_name: string | null;
    teacher_name: string;
    room_code: string | null;
    activeOverride?: {
      id: string;
      override_type: string;
      substitute_teacher_name: string | null;
      reason: string;
    } | null;
  }>;
}

export default function AcademicsTimetableScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [classFilter, setClassFilter] = useState<string>("ALL");
  const todayIso = new Date().toISOString().slice(0, 10);

  const q = useQuery({
    queryKey: ["leadership-daily-timetable", schoolId, branchId, todayIso, epoch],
    queryFn: () =>
      mobileApi.get<DailyTimetableRes>(
        buildQueryPath("/api/v1/school/timetables/daily", { date: todayIso }),
      ),
    enabled: caps.canViewTimetable,
  });

  const classOptions = useMemo(() => {
    const names = new Set((q.data?.slots ?? []).map((s) => s.class_name));
    return ["ALL", ...Array.from(names)];
  }, [q.data]);

  const slots = useMemo(() => {
    const raw = q.data?.slots ?? [];
    if (classFilter === "ALL") return raw;
    return raw.filter((s) => s.class_name === classFilter);
  }, [q.data, classFilter]);

  if (!caps.canViewTimetable) {
    return (
      <AppScreen header={<AppHeader title={t("Timetable")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Timetable")} subtitle={q.data?.dateIso ?? todayIso} showBack />}
    >
      <LeadershipContextBar />

      {classOptions.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {classOptions.map((c) => (
            <FilterChip
              key={c}
              label={c === "ALL" ? t("All") : c}
              selected={classFilter === c}
              onPress={() => setClassFilter(c)}
            />
          ))}
        </ScrollView>
      ) : null}

      {q.isLoading ? (
        <ListSkeleton rows={5} rowHeight={74} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : slots.length === 0 ? (
        <EmptyState title={t("No classes today")} description="No published timetable periods match today." />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader
            title={`Today's Schedule (${slots.length})`}
            actionLabel={caps.canManageSubstitutes ? t("Substitutes") : undefined}
            onActionPress={
              caps.canManageSubstitutes
                ? () => router.push("/(leadership)/academics/substitutes" as never)
                : undefined
            }
          />
          {slots.map((slot) => (
            <TimetableCard
              key={slot.id}
              subjectName={`${slot.subject_name} • ${slot.class_name}${slot.section_name ? ` ${slot.section_name}` : ""}`}
              startTime={slot.start_time}
              endTime={slot.end_time}
              teacherName={slot.activeOverride?.substitute_teacher_name ?? slot.teacher_name}
              roomCode={slot.room_code}
              isSubstitute={Boolean(slot.activeOverride)}
            />
          ))}
        </View>
      )}
    </AppScreen>
  );
}
