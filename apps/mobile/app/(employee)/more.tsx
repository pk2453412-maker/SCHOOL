import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  BookOpen,
  Building2,
  FileText,
  HelpCircle,
  LogOut,
  Package,
  Receipt,
  Settings,
  Shield,
  User,
} from "lucide-react-native";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  AppHeader,
  AppScreen,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { canUseLibraryDesk } from "@/features/workspace/role-routes";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function EmployeeMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const caps = useMobileCapabilities();

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.sm }}>
        {canUseLibraryDesk(bootstrap) && (
          <SurfaceGroup>
            <ListRow
              title={t("Library")}
              leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(librarian)")}
            />
          </SurfaceGroup>
        )}
        <SectionHeader title="HR & Payroll" />
        <SurfaceGroup>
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
            leading={<Package size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(employee)/assets")}
          />
          <ListRow
            title={t("My profile")}
            leading={<User size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={caps.canUseOperationsDesk}
            onPress={() => router.push("/(employee)/profile")}
          />
          {caps.canUseOperationsDesk ? (
            <ListRow
              title="Campus Operations"
              leading={<Package size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(shared)/operations")}
            />
          ) : null}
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
            title={t("Requests")}
            leading={<HelpCircle size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/requests")}
          />
          <ListRow
            title={t("Notifications")}
            leading={<Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/notifications")}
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
    </AppScreen>
  );
}
