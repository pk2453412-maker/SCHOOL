import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, FileText, HelpCircle, LogOut, Package, Receipt, Settings, Shield, User } from "lucide-react-native";
import { QuickActionGrid } from "@/components/cards/domain-cards";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function EmployeeMoreScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <AppCard title="HR, Payroll & Services">
        <QuickActionGrid
          actions={[
            {
              key: "payslips",
              label: t("Payslips"),
              icon: <Receipt size={18} color={colors.accent} />,
              onPress: () => router.push("/(employee)/payslips"),
            },
            {
              key: "docs",
              label: "HR Documents",
              icon: <FileText size={18} color={colors.accent} />,
              onPress: () => router.push("/(employee)/documents"),
            },
            {
              key: "assets",
              label: t("My assets"),
              icon: <Package size={18} color={colors.accent} />,
              onPress: () => router.push("/(employee)/assets"),
            },
            {
              key: "profile",
              label: t("My profile"),
              icon: <User size={18} color={colors.accent} />,
              onPress: () => router.push("/(employee)/profile"),
            },
            {
              key: "reqs",
              label: "Support Requests",
              icon: <HelpCircle size={18} color={colors.accent} />,
              onPress: () => router.push("/(shared)/requests"),
            },
            {
              key: "notif",
              label: t("Notifications"),
              icon: <Bell size={18} color={colors.accent} />,
              onPress: () => router.push("/(shared)/notifications"),
            },
            {
              key: "sec",
              label: "Security",
              icon: <Shield size={18} color={colors.accent} />,
              onPress: () => router.push("/(shared)/security"),
            },
            {
              key: "settings",
              label: "Settings",
              icon: <Settings size={18} color={colors.accent} />,
              onPress: () => router.push("/(shared)/settings"),
            },
          ]}
        />
      </AppCard>

      <View style={{ gap: 10 }}>
        <AppButton
          label={t("Switch school")}
          variant="secondary"
          onPress={() => router.push("/(workspace)/select")}
        />
        <AppButton
          label={t("Sign out")}
          variant="danger"
          onPress={async () => {
            await performSecureLogout();
            router.replace("/(auth)/school-select");
          }}
          icon={<LogOut size={16} color="#FFFFFF" />}
        />
      </View>
    </AppScreen>
  );
}
