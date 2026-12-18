import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Calendar as CalendarIcon } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface CalendarItem {
  id: string;
  source: string;
  title: string;
  category: string;
  startAt: string;
  endAt: string | null;
  branchName: string;
  venue: string | null;
  status: string;
}

export default function LeadershipCalendarScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const currentMonth = new Date().toISOString().slice(0, 7);

  const q = useQuery({
    queryKey: ["leadership-calendar", schoolId, branchId, currentMonth, epoch],
    queryFn: () =>
      mobileApi.get<{ monthIso: string; items: CalendarItem[] }>(
        buildQueryPath("/api/v1/school/calendar", { month: currentMonth }),
      ),
    enabled: caps.canViewCalendar,
  });

  const items = useMemo(() => {
    const raw = q.data?.items ?? [];
    if (sourceFilter === "ALL") return raw;
    return raw.filter((i) => i.source === sourceFilter);
  }, [q.data, sourceFilter]);

  if (!caps.canViewCalendar) {
    return (
      <AppScreen header={<AppHeader title={t("Academic Calendar")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Academic Calendar")} subtitle={q.data?.monthIso ?? currentMonth} showBack />}
    >
      <LeadershipContextBar />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {[
          { key: "ALL", label: t("All") },
          { key: "PUBLIC_EVENT", label: "Events" },
          { key: "INTERNAL_ACADEMIC_CALENDAR", label: t("Academics") },
          { key: "ACADEMIC_HOLIDAY", label: "Holidays" },
          { key: "EMPLOYEE_LEAVE", label: t("Leave") },
        ].map((chip) => (
          <FilterChip
            key={chip.key}
            label={chip.label}
            selected={sourceFilter === chip.key}
            onPress={() => setSourceFilter(chip.key)}
          />
        ))}
      </ScrollView>

      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : items.length === 0 ? (
        <EmptyState title="No scheduled calendar events" />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SurfaceGroup>
            {items.map((ev, idx, arr) => (
              <ListRow
                key={`${ev.source}-${ev.id}`}
                title={ev.title}
                subtitle={`${ev.startAt.slice(0, 10)} • ${ev.branchName}${ev.venue ? ` • ${ev.venue}` : ""}`}
                leading={<CalendarIcon size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label={ev.category} tone="neutral" />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
