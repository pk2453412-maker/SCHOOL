import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  Building2,
  Bus,
  Calendar,
  FileText,
  HelpCircle,
  LogOut,
  MessageSquare,
  Settings,
  Shield,
  Users,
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
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const brandedApp = getMobilePublicEnvironment().brandedApp;

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Family Services" />
        <SurfaceGroup>
          <ListRow
            title={t("Messages")}
            leading={<MessageSquare size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(parent)/messages")}
          />
          <ListRow
            title={t("Leave")}
            leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(parent)/leave")}
          />
          <ListRow
            title="PTM Meetings"
            leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(parent)/meetings")}
          />
          <ListRow
            title="Transport & Hostel"
            leading={<Bus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(parent)/transport-hostel")}
          />
          <ListRow
            title={t("Documents")}
            leading={<FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(parent)/documents")}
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
    </AppScreen>
  );
}
