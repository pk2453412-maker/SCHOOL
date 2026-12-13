import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, Bus, Calendar, FileText, HelpCircle, LogOut, Settings, Shield } from "lucide-react-native";
import { QuickActionGrid } from "@/components/cards/domain-cards";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ParentMoreScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <AppCard title="Family Services">
        <QuickActionGrid
          actions={[
            {
              key: "leave",
              label: t("Leave"),
              icon: <Calendar size={18} color={colors.accent} />,
              onPress: () => router.push("/(parent)/leave"),
            },
            {
              key: "meetings",
              label: "PTM Meetings",
              icon: <Calendar size={18} color={colors.accent} />,
              onPress: () => router.push("/(parent)/meetings"),
            },
            {
              key: "transport",
              label: "Transport & Hostel",
              icon: <Bus size={18} color={colors.accent} />,
              onPress: () => router.push("/(parent)/transport-hostel"),
            },
            {
              key: "docs",
              label: t("Documents"),
              icon: <FileText size={18} color={colors.accent} />,
              onPress: () => router.push("/(parent)/documents"),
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
