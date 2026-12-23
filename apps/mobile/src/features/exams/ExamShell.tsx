import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Award,
  Bell,
  BookOpenCheck,
  ClipboardCheck,
  Home,
  MoreHorizontal,
} from "lucide-react-native";
import {
  AppScreen,
  AppText,
  Avatar,
  ICON_STROKE_WIDTH,
  OfflineBanner,
  ScreenHeader,
  SelectInput,
  StatusIndicator,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { useExamCapabilities, type ExamControllerWorkspaceData } from "./exams-api";
import { useExamStrings } from "./exams-locale";

export type ExamNavTab = "home" | "exams" | "marks" | "results" | "more";

export function ExamShell({
  activeTab,
  title,
  subtitle,
  data,
  selectedExamId,
  onSelectExamId,
  showBack = false,
  refreshing = false,
  onRefresh,
  isOffline = false,
  children,
}: {
  activeTab: ExamNavTab;
  title?: string;
  subtitle?: string;
  data?: ExamControllerWorkspaceData;
  selectedExamId?: string;
  onSelectExamId?: (examId: string) => void;
  showBack?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  isOffline?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const strings = useExamStrings();
  const caps = useExamCapabilities();

  const school = bootstrap?.school?.name ?? "Arclivo School";
  const branch = bootstrap?.branch?.currentBranch?.name ?? strings.tr("Main Campus", "मुख्य शाखा");
  const session = bootstrap?.academicSession?.currentSession?.name ?? "2026-27";
  const controllerName = data?.employeeSelfSummary?.displayName ?? bootstrap?.user.fullName ?? strings.header.controller;

  const tabs = useMemo(
    () =>
      [
        { id: "home" as const, label: strings.tabs.home, route: "/(roles)/exams", Icon: Home, visible: true },
        { id: "exams" as const, label: strings.tabs.exams, route: "/(roles)/exams-list", Icon: BookOpenCheck, visible: caps.canView },
        { id: "marks" as const, label: strings.tabs.marks, route: "/(roles)/exams-marks", Icon: ClipboardCheck, visible: caps.canView || caps.canEnterMarks },
        { id: "results" as const, label: strings.tabs.results, route: "/(roles)/exams-results", Icon: Award, visible: caps.canView || caps.canApproveResults },
        { id: "more" as const, label: strings.tabs.more, route: "/(roles)/exams-more", Icon: MoreHorizontal, visible: true },
      ].filter((t) => t.visible),
    [caps.canApproveResults, caps.canEnterMarks, caps.canView, strings.tabs],
  );

  const examOptions = useMemo(
    () =>
      (data?.examinations ?? []).map((e) => ({
        value: e.id,
        label: `${e.name} (${e.code})`,
      })),
    [data?.examinations],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppScreen
        refreshing={refreshing}
        onRefresh={onRefresh}
        header={
          <ScreenHeader
            title={title ?? strings.dashboard.title}
            subtitle={subtitle ?? `${school} · ${branch} · ${session}`}
            showBack={showBack}
            onBack={showBack ? () => router.back() : undefined}
            rightAction={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Toggle language"
                  onPress={() => void strings.setLanguage(strings.isHi ? "en" : "hi")}
                  style={{
                    minHeight: 36,
                    minWidth: 36,
                    paddingHorizontal: 8,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.surfaceMuted,
                  }}
                >
                  <AppText variant="micro" style={{ fontWeight: "700" }}>
                    {strings.isHi ? "EN" : "हि"}
                  </AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Notifications"
                  onPress={() => router.push("/(roles)/exams-notifications")}
                  style={{
                    minHeight: 36,
                    minWidth: 36,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.surfaceMuted,
                  }}
                >
                  <Bell size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
                </Pressable>
              </View>
            }
          />
        }
      >
        <View style={{ gap: spacing.md, paddingBottom: 88 }}>
          {isOffline ? <OfflineBanner isConnected={false} /> : null}

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: spacing.sm,
              padding: spacing.sm,
              borderRadius: 14,
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 }}>
              <Avatar name={controllerName} size={32} />
              <View style={{ flex: 1 }}>
                <AppText variant="buttonLabel" numberOfLines={1}>
                  {controllerName}
                </AppText>
                <AppText variant="micro" tone="secondary" numberOfLines={1}>
                  {strings.header.controller} · {data?.employeeSelfSummary?.employeeCode ?? new Date().toISOString().slice(0, 10)}
                </AppText>
              </View>
            </View>
            <StatusIndicator label={session} tone="info" />
          </View>

          {examOptions.length > 0 && onSelectExamId ? (
            <SelectInput
              label={strings.tr("Active Examination", "सक्रिय परीक्षा")}
              value={selectedExamId ?? data?.activeExamId ?? examOptions[0]!.value}
              options={examOptions}
              onSelect={onSelectExamId}
            />
          ) : null}

          {!caps.canView ? (
            <StatusIndicator label={strings.unauthorized} tone="error" />
          ) : (
            children
          )}
        </View>
      </AppScreen>

      <View
        style={{
          flexDirection: "row",
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.surfaceElevated,
          paddingVertical: 6,
          paddingHorizontal: 4,
        }}
      >
        {tabs.map((tab) => {
          const active = tab.id === activeTab;
          const Icon = tab.Icon;
          return (
            <Pressable
              key={tab.id}
              onPress={() => router.replace(tab.route as never)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{
                flex: 1,
                minHeight: 46,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                borderRadius: 10,
                backgroundColor: active ? colors.accentSoft : "transparent",
              }}
            >
              <Icon
                size={18}
                color={active ? colors.accent : colors.textSecondary}
                strokeWidth={ICON_STROKE_WIDTH}
              />
              <AppText
                variant="micro"
                numberOfLines={1}
                style={{
                  color: active ? colors.accent : colors.textSecondary,
                  fontWeight: active ? "700" : "500",
                }}
              >
                {tab.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
