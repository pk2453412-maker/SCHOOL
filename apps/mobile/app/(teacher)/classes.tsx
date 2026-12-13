import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";
import type { TeacherDashboardPayload } from "./index";

export default function TeacherClassesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["teacher-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TeacherDashboardPayload>(MOBILE_ENDPOINTS.dashboard("teacher")),
  });

  const classes = query.data?.assignedClasses ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title={t("Classes")} subtitle="Actual teaching assignments" />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={48} />
      ) : query.isError ? (
        <AppErrorState message="Could not load assigned classes." onRetry={() => void query.refetch()} />
      ) : classes.length === 0 ? (
        <AppEmptyState
          title="No assigned teaching classes"
          description="You only see classes and subjects actively assigned to your teacher profile in the current session."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {classes.map((cls) => (
            <AppCard
              key={cls.id}
              title={`${cls.className}${cls.sectionName ? ` - ${cls.sectionName}` : ""}`}
              subtitle={cls.subjectName}
            >
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                Scope-verified class & subject allocation
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Attendance"
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: "/(teacher)/attendance",
                        params: {
                          branchId: cls.branchId,
                          classId: cls.academicClassId,
                          sectionId: cls.sectionId ?? undefined,
                        },
                      })
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Homework"
                    variant="outline"
                    onPress={() =>
                      router.push({
                        pathname: "/(teacher)/homework-create",
                        params: {
                          branchId: cls.branchId,
                          classId: cls.academicClassId,
                          sectionId: cls.sectionId ?? undefined,
                          subjectId: cls.subjectId,
                        },
                      })
                    }
                  />
                </View>
              </View>
            </AppCard>
          ))}
        </View>
      )}
    </AppScreen>
  );
}
