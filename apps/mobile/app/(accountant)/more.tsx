import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  Briefcase,
  Calendar,
  FileSpreadsheet,
  HelpCircle,
  Landmark,
  Layers,
  LogOut,
  Package,
  RefreshCw,
  Settings,
  Shield,
  Wallet,
} from "lucide-react-native";
import {
  AppHeader,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  ListRow,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function AccountantMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAccountantLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const canSwitchWorkspace = (bootstrap?.workspaces.availableRoles.length ?? 0) > 1;

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={t("Accounts Desk")} />}>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="micro" tone="secondary">
            {t("Accounts & Ledger").toUpperCase()}
          </AppText>
          <SurfaceGroup>
            <ListRow
              title={t("Add Income")}
              leading={<Layers size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(accountant)/add-income" as never)}
            />
            <ListRow
              title={t("Refunds & Reversals")}
              leading={<RefreshCw size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(accountant)/refunds" as never)}
            />
            <ListRow
              title={t("New Journal Voucher")}
              leading={<FileSpreadsheet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(accountant)/journal-create" as never)}
            />
            <ListRow
              title={t("Payroll")}
              leading={<Briefcase size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(leadership)/payroll" as never)}
            />
            <ListRow
              title={t("Bank & Reconciliation")}
              leading={<Landmark size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(accountant)/reconciliation" as never)}
            />
            <ListRow
              title={t("Financial Years & Budgets")}
              leading={<Wallet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(accountant)/budgets" as never)}
            />
            <ListRow
              title={t("Vendors & Purchases")}
              leading={<Package size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(accountant)/procurement" as never)}
            />
          </SurfaceGroup>
        </View>

        <View style={{ gap: spacing.xs }}>
          <AppText variant="micro" tone="secondary">
            {t("Employee Services").toUpperCase()}
          </AppText>
          <SurfaceGroup>
            <ListRow
              title={t("My Attendance")}
              leading={<Calendar size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/attendance" as never)}
            />
            <ListRow
              title={t("Leave Requests")}
              leading={<FileSpreadsheet size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(employee)/leave" as never)}
            />
            <ListRow
              title={t("My Payslips")}
              leading={<Layers size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(employee)/payslips" as never)}
            />
          </SurfaceGroup>
          <AppText variant="micro" tone="secondary">
            {t("Personal employee records remain separate from school accounting.")}
          </AppText>
        </View>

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
            title={t("Notifications")}
            leading={<Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/notifications" as never)}
          />
          <ListRow
            title={t("My Profile & Preferences")}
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
      </View>
    </AppScreen>
  );
}
