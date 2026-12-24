import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  PermissionDeniedState,
  StatusIndicator,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalCard,
  PrincipalHeader,
  PrincipalProgressBar,
  PrincipalScreen,
} from "@/features/principal/PrincipalUi";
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
  const { colors, spacing } = usePrincipalTheme();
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
      <PrincipalScreen header={<PrincipalHeader title={t("Syllabus Progress")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </PrincipalScreen>
    );
  }

  const syllabuses = q.data?.syllabuses ?? [];

  return (
    <PrincipalScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <PrincipalHeader
          title={t("Syllabus Progress")}
          subtitle={bootstrap?.academicSession.currentSession?.name}
          showBack
        />
      }
    >
      <View style={{ gap: spacing.sm }}>
        {q.isLoading ? (
          <DirectorySkeleton rows={5} />
        ) : q.isError ? (
          <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : syllabuses.length === 0 ? (
          <EmptyState title="No syllabuses configured for this session" />
        ) : (
          syllabuses.map((s) => {
            const pct = typeof s.completionPercent === "number" ? Math.round(s.completionPercent) : 0;
            const label =
              typeof s.completionPercent === "number" ? `${pct}%` : s.status ?? "ACTIVE";
            const meta = [
              s.className ?? s.academicClass?.name,
              s.subjectName ?? s.subject?.name,
              s.chapters ? `${s.chapters.length} chapter(s)` : null,
            ]
              .filter(Boolean)
              .join(" • ");
            return (
              <PrincipalCard key={s.id}>
                <View style={{ gap: spacing.xs + 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, minWidth: 0 }}>
                      <View
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 9,
                          backgroundColor: colors.primarySoft,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <BookOpen size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />
                      </View>
                      <PrincipalProgressBar
                        label={s.title ?? s.name ?? "Syllabus"}
                        valueLabel={label}
                        percentage={typeof s.completionPercent === "number" ? pct : 100}
                        tone={pct >= 80 ? "success" : "primary"}
                      />
                    </View>
                    <StatusIndicator
                      label={s.status ?? (pct >= 80 ? "ON TRACK" : "ACTIVE")}
                      tone={pct >= 80 ? "success" : "accent"}
                      showIcon={false}
                    />
                  </View>
                  {meta ? (
                    <StatusIndicator label={meta} tone="neutral" showIcon={false} />
                  ) : null}
                </View>
              </PrincipalCard>
            );
          })
        )}
      </View>
    </PrincipalScreen>
  );
}
