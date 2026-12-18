import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  Bell,
  Building2,
  Calendar,
  FileText,
  HelpCircle,
  Library,
  LogOut,
  Settings,
  Shield,
} from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  Avatar,
  ICON_STROKE_WIDTH,
  ListRow,
  ProfileSkeleton,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function StudentProfileScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const brandedApp = getMobilePublicEnvironment().brandedApp;

  const query = useQuery({
    queryKey: ["student-profile", epoch],
    queryFn: () =>
      mobileApi.get<{
        fullName?: string;
        admissionNumber?: string;
        rollNumber?: string | null;
        className?: string | null;
        sectionName?: string | null;
        houseName?: string | null;
        guardians?: Array<{ name: string; relationship: string }>;
      }>("/api/v1/school/self-service/student/profile"),
  });

  const p = query.data;
  const fullName = p?.fullName ?? bootstrap?.user.fullName ?? "Student";

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title={t("Profile")} />}
    >
      {query.isLoading ? (
        <ProfileSkeleton />
      ) : query.isError ? (
        <ApiQueryErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.xl }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Avatar name={fullName} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="sectionTitle">{fullName}</AppText>
              <AppText variant="meta" tone="secondary" tabular>
                {[p?.className, p?.sectionName, p?.admissionNumber ? `#${p.admissionNumber}` : null]
                  .filter(Boolean)
                  .join(" • ")}
              </AppText>
            </View>
          </View>

          {p ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Academic Record" />
              <SurfaceGroup>
                <ListRow title="Admission #" trailing={<AppText variant="bodyMedium" tabular>{p.admissionNumber ?? "—"}</AppText>} />
                <ListRow title="Roll Number" trailing={<AppText variant="bodyMedium" tabular>{p.rollNumber ?? "—"}</AppText>} />
                <ListRow
                  title="House"
                  showDivider={Boolean(p.guardians?.length)}
                  trailing={<AppText variant="bodyMedium">{p.houseName ?? "—"}</AppText>}
                />
                {p.guardians?.map((g, i, arr) => (
                  <ListRow
                    key={i}
                    title={g.name}
                    subtitle={g.relationship}
                    showDivider={i < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Academics & Campus" />
            <SurfaceGroup>
              <ListRow
                title={t("Results")}
                leading={<Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/results")}
              />
              <ListRow
                title={t("Timetable")}
                leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/calendar")}
              />
              <ListRow
                title={t("Attendance")}
                leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/attendance")}
              />
              <ListRow
                title="Library & Bus"
                leading={<Library size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/campus")}
              />
              <ListRow
                title={t("My documents")}
                leading={<FileText size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(student)/documents")}
              />
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Account")} />
            <SurfaceGroup>
              {!brandedApp || (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ? (
                <ListRow
                  title={t("Workspaces & Context")}
                  leading={<Building2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(workspace)/select")}
                />
              ) : null}
              <ListRow
                title={t("Notifications")}
                leading={<Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(shared)/notifications")}
              />
              <ListRow
                title={t("Requests")}
                leading={<HelpCircle size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(shared)/requests")}
              />
              <ListRow
                title={t("Security")}
                leading={<Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(shared)/security")}
              />
              <ListRow
                title={t("Settings")}
                leading={<Settings size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(shared)/settings")}
              />
            </SurfaceGroup>
          </View>

          <SurfaceGroup>
            <ListRow
              title={t("Sign out")}
              destructive
              leading={<LogOut size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
              showDivider={false}
              onPress={async () => {
                await performSecureLogout();
                router.replace(getFallbackRouteForUnauthenticated());
              }}
            />
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
