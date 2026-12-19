import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Building2,
  ClipboardList,
  FileText,
  HelpCircle,
  LogOut,
  Package,
  QrCode,
  Receipt,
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
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function EmployeeProfileScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const caps = useMobileCapabilities();

  const query = useQuery({
    queryKey: ["employee-profile", epoch],
    queryFn: () =>
      mobileApi.get<{
        fullName?: string;
        employeeCode?: string;
        designationName?: string | null;
        departmentName?: string | null;
        shiftName?: string | null;
        workEmail?: string | null;
      }>("/api/v1/school/self-service/employee/profile"),
  });

  const p = query.data;
  const fullName = p?.fullName ?? bootstrap?.user.fullName ?? "Employee";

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
              <AppText variant="meta" tone="secondary">
                {[p?.designationName, p?.departmentName].filter(Boolean).join(" • ") || p?.employeeCode}
              </AppText>
            </View>
          </View>

          {p ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Employment Details" />
              <SurfaceGroup>
                <ListRow title="Employee Code" trailing={<AppText variant="bodyMedium" tabular>{p.employeeCode ?? "—"}</AppText>} />
                <ListRow title="Shift" trailing={<AppText variant="bodyMedium">{p.shiftName ?? "—"}</AppText>} />
                <ListRow
                  title="Work Email"
                  showDivider={false}
                  trailing={<AppText variant="bodyMedium">{p.workEmail ?? bootstrap?.user.email ?? "—"}</AppText>}
                />
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Work & HR" />
            <SurfaceGroup>
              <ListRow
                title={t("Tasks")}
                leading={<ClipboardList size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/tasks")}
              />
              <ListRow
                title={t("Payslips")}
                leading={<Receipt size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/payslips")}
              />
              <ListRow
                title="HR Documents"
                leading={<FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/documents")}
              />
              <ListRow
                title={t("My assets")}
                leading={<Package size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/assets")}
              />
              {caps.canUseOperationsDesk ? (
                <ListRow
                  title="Campus Operations"
                  leading={<QrCode size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(shared)/operations")}
                />
              ) : null}
              <ListRow
                title={t("Scan QR / Barcode")}
                leading={<QrCode size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(shared)/scanner")}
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
