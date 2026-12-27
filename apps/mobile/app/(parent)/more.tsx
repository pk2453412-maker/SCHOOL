import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  BookMarked,
  BookOpen,
  Building2,
  Bus,
  Calendar,
  CalendarCheck,
  Clock,
  FileText,
  GraduationCap,
  HelpCircle,
  Inbox,
  LogOut,
  Search,
  Settings,
  Shield,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react-native";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  AppHeader,
  AppScreen,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useSwitchParentChild } from "@/features/parent/parent-queries";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  return (
    <AppScreen
      header={
        <AppHeader
          title={t("More")}
          subtitle={
            activeChild
              ? `${bootstrap?.school.name} · ${activeChild.fullName}`
              : bootstrap?.school.name
          }
        />
      }
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Child & Academics")} />
        <SurfaceGroup>
          <ListRow
            title={t("Child Profile")}
            leading={<UserCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(parent)/child-profile")}
          />
          {activeChild?.can_access_attendance && (
            <ListRow
              title={t("Attendance & Calendar")}
              leading={
                <CalendarCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
              }
              showChevron
              onPress={() => router.push("/(parent)/attendance")}
            />
          )}
          {activeChild?.can_access_attendance && (
            <ListRow
              title={t("Leave Requests")}
              leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(parent)/leave")}
            />
          )}
          {activeChild?.can_access_academics && (
            <ListRow
              title={t("Timetable")}
              leading={<Clock size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(parent)/timetable")}
            />
          )}
          {activeChild?.can_access_academics && (
            <ListRow
              title={t("Homework")}
              leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(parent)/homework")}
            />
          )}
          {activeChild?.can_access_academics && (
            <ListRow
              title={t("Learning Resources")}
              leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(parent)/learning")}
            />
          )}
          {activeChild?.can_access_academics && (
            <ListRow
              title={t("Academic Performance")}
              leading={
                <TrendingUp size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
              }
              showChevron
              onPress={() => router.push("/(parent)/performance")}
            />
          )}
          {activeChild?.can_access_academics && (
            <ListRow
              title={t("Examinations & Report Cards")}
              leading={
                <GraduationCap size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
              }
              showChevron
              showDivider={false}
              onPress={() => router.push("/(parent)/examinations")}
            />
          )}
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("School Services")} />
        <SurfaceGroup>
          {activeChild?.can_access_academics && (
            <ListRow
              title={t("Parent-Teacher Meetings")}
              leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(parent)/meetings")}
            />
          )}
          <ListRow
            title={t("School Calendar")}
            leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(parent)/calendar")}
          />
          <ListRow
            title={t("Transport & Hostel")}
            leading={<Bus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(parent)/transport-hostel")}
          />
          <ListRow
            title={t("Library")}
            leading={<BookMarked size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(parent)/library")}
          />
          {activeChild?.can_access_documents && (
            <ListRow
              title={t("Documents & ID Card")}
              leading={<FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => router.push("/(parent)/documents")}
            />
          )}
          <ListRow
            title={t("Request Center")}
            leading={<Inbox size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/requests")}
          />
          <ListRow
            title={t("Search")}
            leading={<Search size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(parent)/search")}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Account")} />
        <SurfaceGroup>
          <ListRow
            title={t("Notifications")}
            leading={<Bell size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/notifications")}
          />
          <ListRow
            title={t("Profile & Preferences")}
            subtitle={t("Language, theme and profile settings")}
            leading={<Settings size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/settings")}
          />
          <ListRow
            title={t("Security")}
            leading={<Shield size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/security")}
          />
          <ListRow
            title={t("Switch workspace")}
            leading={<Building2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(workspace)/select")}
          />
          <ListRow
            title={t("Help & Support")}
            leading={<HelpCircle size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(shared)/requests")}
          />
          <ListRow
            title={t("Sign out")}
            leading={<LogOut size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
            showDivider={false}
            onPress={() =>
              void performSecureLogout({
                clearSchoolSelection: !brandedApp,
                onNavigate: (fallback) =>
                  router.replace((fallback ?? getFallbackRouteForUnauthenticated()) as never),
              })
            }
          />
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
