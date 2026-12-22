import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { RoleWorkspaceShell } from "@/components/workspace/RoleWorkspaceShell";
import {
  ApiQueryErrorState,
  DashboardSkeleton,
  EmptyState,
  ListRow,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { TARGET_12_ROLE_REGISTRY } from "@/features/workspace/role-registry";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface ExamRow {
  id: string;
  name?: string;
  title?: string;
  status?: string;
  startDate?: string | null;
}

export default function ExamControllerShellScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { language } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? "");
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const q = useQuery({
    queryKey: ["role-shell-exams", schoolId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ examinations?: ExamRow[]; items?: ExamRow[] }>(
        "/api/v1/school/examinations?limit=15",
        { signal },
      ),
  });

  const rows = q.data?.examinations ?? q.data?.items ?? [];

  return (
    <RoleWorkspaceShell
      spec={TARGET_12_ROLE_REGISTRY.EXAMINATION_CONTROLLER}
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
    >
      {q.isLoading && !q.data ? (
        <DashboardSkeleton />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader
            title={language === "hi" ? "परीक्षाएँ" : "Examinations"}
            actionLabel={language === "hi" ? "सभी" : "Open"}
            onActionPress={() => router.push("/(leadership)/examinations" as never)}
          />
          {rows.length === 0 ? (
            <EmptyState title={language === "hi" ? "कोई परीक्षा निर्धारित नहीं है" : "No examinations scheduled"} />
          ) : (
            <SurfaceGroup>
              {rows.slice(0, 6).map((ex, idx, arr) => (
                <ListRow
                  key={ex.id}
                  title={ex.name ?? ex.title ?? "Examination"}
                  subtitle={ex.startDate?.slice(0, 10) ?? undefined}
                  trailing={
                    <StatusIndicator
                      label={(ex.status ?? "DRAFT").replace(/_/g, " ")}
                      tone={ex.status === "RESULTS_PUBLISHED" ? "success" : "info"}
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => router.push(`/(leadership)/examinations/${ex.id}` as never)}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      )}
    </RoleWorkspaceShell>
  );
}
