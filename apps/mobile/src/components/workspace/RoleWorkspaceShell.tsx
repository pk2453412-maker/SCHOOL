import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  Briefcase,
  Calendar,
  FileBadge2,
  HelpCircle,
  LogOut,
  Package,
  RefreshCw,
  Settings,
  Shield,
  UserCheck,
} from "lucide-react-native";
import {
  AppHeader,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { WorkspaceSwitcher } from "@/components/navigation/workspace-bars";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  filterAuthorizedQuickActions,
  type TargetRoleWorkspaceSpec,
} from "@/features/workspace/role-registry";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export function RoleWorkspaceShell({
  spec,
  refreshing,
  onRefresh,
  children,
  footer,
  showEmployeeServices = true,
}: {
  spec: TargetRoleWorkspaceSpec;
  refreshing?: boolean;
  onRefresh?: () => void;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  showEmployeeServices?: boolean;
}) {
  const router = useRouter();
  const { colors, spacing, touchTargets } = useAppTheme();
  const { t, language } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const canSwitchWorkspace = (bootstrap?.workspaces.availableRoles.length ?? 0) > 1;
  const roleLabel = language === "hi" ? spec.displayNameHi : spec.displayName;
  const actions = filterAuthorizedQuickActions(spec, bootstrap);

  const headerActions = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("Notifications")}
      onPress={() => router.push("/(shared)/notifications" as never)}
      style={{
        minWidth: touchTargets.iconButtonSize,
        minHeight: touchTargets.iconButtonSize,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Bell size={20} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
    </Pressable>
  );

  return (
    <AppScreen
      refreshing={refreshing}
      onRefresh={onRefresh}
      footer={footer}
      header={
        <AppHeader
          title={bootstrap?.user.fullName ?? roleLabel}
          subtitle={[
            roleLabel,
            bootstrap?.school.shortName || bootstrap?.school.name,
            bootstrap?.branch.currentBranch?.name,
          ]
            .filter(Boolean)
            .join(" · ")}
          rightAction={headerActions}
        />
      }
    >
      <View style={{ gap: spacing.lg }}>
        {bootstrap && activeRole ? (
          <WorkspaceSwitcher
            bootstrap={bootstrap}
            activeRole={activeRole}
            onSelectRole={(nextRole) => {
              setActiveRole(nextRole);
              router.replace(homeRouteForRole(nextRole, bootstrap) as never);
            }}
          />
        ) : null}

        {children}

        {actions.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={language === "hi" ? "त्वरित कार्य" : "Quick Actions"} />
            <SurfaceGroup>
              {actions.map((qa, idx, arr) => (
                <ListRow
                  key={qa.id}
                  title={language === "hi" ? qa.labelHi : qa.label}
                  subtitle={language === "hi" ? qa.subtitleHi : qa.subtitle}
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => router.push(qa.route as never)}
                />
              ))}
            </SurfaceGroup>
          </View>
        ) : null}

        {showEmployeeServices && spec.supportsEmployeeSelfService ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={language === "hi" ? "मेरा कार्यस्थल" : "My Workspace"}
              actionLabel={language === "hi" ? "सभी" : "All"}
              onActionPress={() => router.push("/(roles)/my-workspace" as never)}
            />
            <SurfaceGroup>
              <ListRow
                title={language === "hi" ? "मेरी उपस्थिति" : "My Attendance"}
                leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/attendance" as never)}
              />
              <ListRow
                title={language === "hi" ? "अवकाश अनुरोध" : "My Leave"}
                leading={<UserCheck size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/leave" as never)}
              />
              <ListRow
                title={language === "hi" ? "मेरी वेतन पर्चियाँ" : "My Payslips"}
                leading={<Briefcase size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(employee)/payslips" as never)}
              />
            </SurfaceGroup>
            <AppText variant="micro" tone="secondary">
              {language === "hi"
                ? "व्यक्तिगत कर्मचारी सेवाएँ विभाग संचालन से अलग रखी गई हैं।"
                : "Personal employee services stay separated from department operations."}
            </AppText>
          </View>
        ) : null}

        <SurfaceGroup>
          {canSwitchWorkspace ? (
            <ListRow
              title={t("Switch Workspace")}
              leading={<RefreshCw size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(workspace)/select" as never)}
            />
          ) : null}
          <ListRow
            title={t("Settings")}
            leading={<Settings size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/settings" as never)}
          />
          <ListRow
            title={t("Security")}
            leading={<Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/security" as never)}
          />
          <ListRow
            title={t("Help & Support")}
            leading={<HelpCircle size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/requests" as never)}
          />
          <ListRow
            title={t("Sign out")}
            leading={<LogOut size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
            showDivider={false}
            onPress={() =>
              void performSecureLogout({
                clearSchoolSelection: !brandedApp,
                onNavigate: (fallback?: string) =>
                  router.replace((fallback ?? getFallbackRouteForUnauthenticated()) as never),
              })
            }
          />
        </SurfaceGroup>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <StatusIndicator label={`Phase ${spec.targetPhase} Roadmap`} tone="info" showIcon={false} />
        </View>
      </View>
    </AppScreen>
  );
}

export function MyWorkspaceHubContent() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  return (
    <View style={{ gap: spacing.lg }}>
      <SurfaceGroup>
        <ListRow
          title={language === "hi" ? "मेरी प्रोफ़ाइल" : "My Profile"}
          leading={<UserCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          showChevron
          onPress={() => router.push("/(employee)/profile" as never)}
        />
        <ListRow
          title={language === "hi" ? "मेरी उपस्थिति" : "My Attendance"}
          leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          showChevron
          onPress={() => router.push("/(employee)/attendance" as never)}
        />
        <ListRow
          title={language === "hi" ? "मेरे अवकाश" : "My Leave"}
          leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          showChevron
          onPress={() => router.push("/(employee)/leave" as never)}
        />
        <ListRow
          title={language === "hi" ? "मेरी वेतन पर्चियाँ" : "My Payslips"}
          leading={<Briefcase size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          showChevron
          onPress={() => router.push("/(employee)/payslips" as never)}
        />
        <ListRow
          title={language === "hi" ? "मेरे दस्तावेज़" : "My Documents"}
          leading={<FileBadge2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          showChevron
          onPress={() => router.push("/(employee)/documents" as never)}
        />
        <ListRow
          title={language === "hi" ? "मेरी संपत्ति" : "My Assets"}
          leading={<Package size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          showChevron
          showDivider={false}
          onPress={() => router.push("/(employee)/assets" as never)}
        />
      </SurfaceGroup>
    </View>
  );
}
