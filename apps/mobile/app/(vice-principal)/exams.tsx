import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Award, Shield } from "lucide-react-native";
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
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import type { InvigilatorDutyRow } from "@/features/vice-principal/vp-api";
import { useVpLocale } from "@/features/vice-principal/vp-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface ExamRow {
  id: string;
  name: string;
  code?: string;
  status: string;
  startDate?: string | null;
}

export default function VicePrincipalExamsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useVpLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "NONE";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [tab, setTab] = useState<"EXAMS" | "INVIGILATION">("EXAMS");

  const examsQ = useQuery({
    queryKey: ["vp-exams", schoolId, branchId, sessionId, epoch],
    enabled: caps.canViewExams && tab === "EXAMS" && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ examinations?: ExamRow[] }>("/api/v1/school/examinations", { signal }),
  });

  const invigQ = useQuery({
    queryKey: ["vp-invigilators", schoolId, branchId, sessionId, epoch],
    enabled: caps.canViewExams && tab === "INVIGILATION" && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ invigilators?: InvigilatorDutyRow[] }>(
        "/api/v1/school/examinations/invigilators",
        { signal },
      ),
  });

  if (!caps.canViewExams) {
    return (
      <AppScreen header={<AppHeader title={t("Exam Coordination")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const exams = examsQ.data?.examinations ?? [];
  const duties = invigQ.data?.invigilators ?? [];

  return (
    <AppScreen
      refreshing={tab === "EXAMS" ? examsQ.isRefetching : invigQ.isRefetching}
      onRefresh={() => (tab === "EXAMS" ? void examsQ.refetch() : void invigQ.refetch())}
      header={<AppHeader title={t("Exam Coordination")} showBack />}
    >
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "EXAMS", label: t("Examinations") },
          { value: "INVIGILATION", label: t("Invigilation Duties") },
        ]}
      />

      {tab === "EXAMS" ? (
        examsQ.isLoading ? (
          <DirectorySkeleton rows={5} />
        ) : examsQ.isError ? (
          <ApiQueryErrorState error={examsQ.error} onRetry={() => void examsQ.refetch()} />
        ) : exams.length === 0 ? (
          <EmptyState title="No examinations scheduled" />
        ) : (
          <View style={{ gap: spacing.sm }}>
            <SurfaceGroup>
              {exams.map((ex, idx) => (
                <ListRow
                  key={ex.id}
                  title={ex.name}
                  subtitle={[ex.code, ex.startDate ? ex.startDate.slice(0, 10) : null]
                    .filter(Boolean)
                    .join(" • ")}
                  leading={<Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    <StatusIndicator
                      label={ex.status}
                      tone={ex.status === "RESULTS_PUBLISHED" || ex.status === "COMPLETED" ? "success" : "accent"}
                    />
                  }
                  showChevron
                  showDivider={idx < exams.length - 1}
                  onPress={() =>
                    router.push({
                      pathname: "/(leadership)/examinations/[id]",
                      params: { id: ex.id },
                    } as never)
                  }
                />
              ))}
            </SurfaceGroup>
          </View>
        )
      ) : invigQ.isLoading ? (
        <DirectorySkeleton rows={5} />
      ) : invigQ.isError ? (
        <ApiQueryErrorState error={invigQ.error} onRetry={() => void invigQ.refetch()} />
      ) : duties.length === 0 ? (
        <EmptyState title="No invigilation duties assigned" />
      ) : (
        <SurfaceGroup>
          {duties.map((duty, idx) => (
            <ListRow
              key={duty.id}
              title={duty.employeeName ?? duty.employee?.displayName ?? duty.employee?.fullName ?? "Invigilator"}
              subtitle={[
                duty.examName,
                duty.subjectName,
                duty.roomName ?? duty.roomCode,
                duty.examDate ? duty.examDate.slice(0, 10) : null,
                duty.startTime && duty.endTime ? `${duty.startTime}–${duty.endTime}` : null,
              ]
                .filter(Boolean)
                .join(" • ")}
              leading={<Shield size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              trailing={
                duty.role || duty.status ? (
                  <StatusIndicator label={duty.role ?? duty.status ?? "ASSIGNED"} tone="neutral" showIcon={false} />
                ) : undefined
              }
              showDivider={idx < duties.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
