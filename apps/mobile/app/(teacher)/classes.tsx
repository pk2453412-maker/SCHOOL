import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import type { TeacherDashboardPayload } from "./index";

export default function TeacherClassesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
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
      header={<ScreenHeader title={t("Classes")} />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : classes.length === 0 ? (
        <EmptyState title="No assigned classes" />
      ) : (
        <SurfaceGroup>
          {classes.map((cls, idx) => (
            <View key={cls.id}>
              <ListRow
                title={`${cls.className}${cls.sectionName ? ` – ${cls.sectionName}` : ""}`}
                subtitle={cls.subjectName}
                leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showDivider={false}
              />
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.sm,
                  paddingHorizontal: spacing.lg,
                  paddingBottom: spacing.md,
                  borderBottomWidth: idx < classes.length - 1 ? 1 : 0,
                  borderBottomColor: colors.divider,
                }}
              >
                <View style={{ flex: 1 }}>
                  <SecondaryButton
                    label="Attendance"
                    compact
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
                  <SecondaryButton
                    label="Homework"
                    compact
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
            </View>
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
