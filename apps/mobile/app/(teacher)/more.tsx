import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  Briefcase,
  Building2,
  ClipboardCheck,
  FileSpreadsheet,
  Layers,
  LogOut,
  QrCode,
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

export default function TeacherMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const brandedApp = getMobilePublicEnvironment().brandedApp;

  return (
    <AppScreen header={<AppHeader title={t("More")} subtitle={bootstrap?.school.name} />}>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Academics")} />
        <SurfaceGroup>
          <ListRow
            title="Examination Marks"
            leading={<FileSpreadsheet size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/marks")}
          />
          <ListRow
            title={t("Lesson plans")}
            leading={<ClipboardCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/lesson-plans")}
          />
          <ListRow
            title="PTM Meetings"
            leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(teacher)/meetings")}
          />
          <ListRow
            title="Employee HR & Payslips"
            leading={<Briefcase size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(employee)")}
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
            title={t("Offline queue")}
            leading={<Layers size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/offline-queue")}
          />
          <ListRow
            title={t("Scan QR / Barcode")}
            leading={<QrCode size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/scanner")}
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
