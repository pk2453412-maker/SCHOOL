import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  FileText,
  GraduationCap,
  HelpCircle,
  LogOut,
  RefreshCw,
  Settings,
  Shield,
} from "lucide-react-native";
import {
  AppHeader,
  AppScreen,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useBranchScope } from "@/features/branch/branch-api";
import { useBranchLocale } from "@/features/branch/branch-locale";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function BranchMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useBranchLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const { branchName } = useBranchScope();
  const hasEmployeeLink = Boolean(bootstrap?.workspaces.identities.employee);
  const canSwitchWorkspace = (bootstrap?.workspaces.availableRoles.length ?? 0) > 1;

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={branchName || bootstrap?.school.name} />}>
      <View style={{ gap: spacing.lg }}>
        <SurfaceGroup>
          <ListRow
            title={t("Branch Profile")}
            leading={<Building2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(branch)/profile" as never)}
          />
          <ListRow
            title={t("Approvals")}
            leading={<CheckSquare size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(admin)/approvals" as never)}
          />
          <ListRow
            title={t("Notifications")}
            leading={<Bell size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(shared)/notifications" as never)}
          />
        </SurfaceGroup>

        {hasEmployeeLink ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("My Workspace")} />
            <SurfaceGroup>
              <ListRow title={t("My Attendance")} leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/attendance" as never)} />
              <ListRow title={t("My Leave")} leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/leave" as never)} />
              <ListRow title={t("My Payslips")} leading={<GraduationCap size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron onPress={() => router.push("/(employee)/payslips" as never)} />
              <ListRow title={t("My Documents")} leading={<FileText size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} showChevron showDivider={false} onPress={() => router.push("/(employee)/documents" as never)} />
            </SurfaceGroup>
          </View>
        ) : null}

        <SurfaceGroup>
          {canSwitchWorkspace ? (
            <ListRow
              title={t("Switch Workspace")}
              leading={<RefreshCw size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(workspace)/select" as never)}
            />
          ) : null}
          <ListRow
            title={t("Support")}
            leading={<HelpCircle size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/requests" as never)}
          />
          <ListRow
            title={t("Security")}
            leading={<Shield size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/security" as never)}
          />
          <ListRow
            title={t("Settings")}
            leading={<Settings size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/settings" as never)}
          />
          <ListRow
            title={t("Sign out")}
            destructive
            leading={<LogOut size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
            showDivider={false}
            onPress={async () => {
              await performSecureLogout();
              router.replace(getFallbackRouteForUnauthenticated());
            }}
          />
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
