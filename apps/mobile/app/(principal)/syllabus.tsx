import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface SyllabusRow {
  id: string;
  title?: string;
  name?: string;
  className?: string;
  subjectName?: string;
  academicClass?: { name?: string } | null;
  subject?: { name?: string } | null;
  status?: string;
  completionPercent?: number | null;
  chapters?: Array<{ id: string }>;
}

export default function PrincipalSyllabusScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const sessionId = bootstrap?.academicSession.currentSession?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const q = useQuery({
    queryKey: ["principal-syllabus", schoolId, sessionId ?? "ALL", epoch],
    enabled: (caps.canViewAcademics || caps.canViewHomeworkPlans) && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ syllabuses?: SyllabusRow[] }>(
        buildQueryPath("/api/v1/school/lms/syllabus", {
          academicSessionId: sessionId || undefined,
        }),
        { signal },
      ),
  });

  if (!caps.canViewAcademics && !caps.canViewHomeworkPlans) {
    return (
      <AppScreen header={<AppHeader title={t("Syllabus Progress")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const syllabuses = q.data?.syllabuses ?? [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <AppHeader
          title={t("Syllabus Progress")}
          subtitle={bootstrap?.academicSession.currentSession?.name}
          showBack
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {q.isLoading ? (
          <DirectorySkeleton rows={5} />
        ) : q.isError ? (
          <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : syllabuses.length === 0 ? (
          <EmptyState title="No syllabuses configured for this session" />
        ) : (
          <SurfaceGroup>
            {syllabuses.map((s, idx, arr) => {
              const label =
                typeof s.completionPercent === "number"
                  ? `${Math.round(s.completionPercent)}%`
                  : s.status ?? "ACTIVE";
              return (
                <ListRow
                  key={s.id}
                  leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={s.title ?? s.name ?? "Syllabus"}
                  subtitle={[
                    s.className ?? s.academicClass?.name,
                    s.subjectName ?? s.subject?.name,
                    s.chapters ? `${s.chapters.length} chapter(s)` : null,
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                  trailing={
                    <StatusIndicator
                      label={label}
                      tone={
                        typeof s.completionPercent === "number" && s.completionPercent >= 80
                          ? "success"
                          : "accent"
                      }
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                />
              );
            })}
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
