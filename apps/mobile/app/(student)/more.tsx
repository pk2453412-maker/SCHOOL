import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, FileText, Layers, LogOut, QrCode, Settings, Shield, User } from "lucide-react-native";
import { QuickActionGrid } from "@/components/cards/domain-cards";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function StudentMoreScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <AppCard title="Student Services & Tools">
        <QuickActionGrid
          actions={[
            {
              key: "profile",
              label: t("My profile"),
              icon: <User size={18} color={colors.accent} />,
              onPress: () => router.push("/(student)/profile"),
            },
            {
              key: "docs",
              label: t("My documents"),
              icon: <FileText size={18} color={colors.accent} />,
              onPress: () => router.push("/(student)/documents"),
            },
            {
              key: "notif",
              label: t("Notifications"),
              icon: <Bell size={18} color={colors.accent} />,
              onPress: () => router.push("/(shared)/notifications"),
            },
            {
              key: "qr",
              label: t("Scan QR / Barcode"),
              icon: <QrCode size={18} color={colors.accent} />,
              onPress: () => router.push("/(shared)/scanner"),
            },
            {
              key: "offline",
              label: t("Offline queue"),
              icon: <Layers size={18} color={colors.accent} />,
              onPress: () => router.push("/(shared)/offline-queue"),
            },
            {
              key: "reqs",
              label: "Service Requests",
              icon: <FileText size={18} color={colors.accent} />,
              onPress: () => router.push("/(shared)/requests"),
            },
            {
              key: "sec",
              label: "Account Security",
              icon: <Shield size={18} color={colors.accent} />,
              onPress: () => router.push("/(shared)/security"),
            },
            {
              key: "settings",
              label: "Preferences",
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
