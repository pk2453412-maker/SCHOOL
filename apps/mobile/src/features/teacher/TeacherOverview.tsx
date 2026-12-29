import React from "react";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useRouter } from "expo-router";
import {
  ArrowUpRight,
  BookOpen,
  CheckSquare,
  ClipboardCheck,
  Clock3,
  FileSpreadsheet,
  MapPin,
  NotebookPen,
  Users,
} from "lucide-react-native";
import {
  studentCampusPath,
  teacherDate,
  teacherOverview,
  type TeacherDashboardPayload,
} from "@arclivo/portal-core";
import { AppText, SectionHeader, SurfaceGroup, useAppTheme } from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

const links = {
  attendance: ["/(teacher)/attendance", CheckSquare],
  homework: ["/(teacher)/homework", BookOpen],
  reviews: ["/(teacher)/submission-review", ClipboardCheck],
  marks: ["/(teacher)/marks", FileSpreadsheet],
  lessons: ["/(teacher)/lesson-plans", NotebookPen],
  meetings: ["/(teacher)/meetings", Users],
  classes: ["/(teacher)/classes", Users],
} as const;

export function TeacherOverview({
  data,
  onRetry,
}: {
  data: TeacherDashboardPayload;
  onRetry: () => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const router = useRouter();
  const { t, deviceLocaleTag } = useAppLocale();
  const {
    focus,
    heroState,
    isTimetableUnavailable,
    focusLabel,
    title,
    metrics,
    unavailable,
  } = teacherOverview(data);

  const hasDynamicTitle =
    heroState === "CURRENT" || heroState === "NEXT" || heroState === "HOLIDAY";

  return (
    <>
      <View
        style={{
          backgroundColor: "#044C3C",
          borderRadius: radius.md,
          padding: spacing.md,
          overflow: "hidden",
          minHeight: 160,
          justifyContent: "center",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 0,
            right: "-27%",
            width: "82%",
            aspectRatio: 480 / 190,
            opacity: 0.83,
          }}
        >
          <Svg width="100%" height="100%" viewBox="0 0 480 190">
            <Path d={studentCampusPath} stroke="#CEEFD8" strokeWidth={1.5} fill="none" />
          </Svg>
        </View>

        <View style={{ width: "70%", gap: 6, alignItems: "flex-start" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: "#C6F9DE",
              }}
            />
            <AppText
              variant="micro"
              color="#C6F9DE"
              style={{ letterSpacing: 1, fontWeight: "700", textTransform: "uppercase" }}
            >
              {t(focusLabel)}
            </AppText>
          </View>

          <AppText variant="screenTitle" color="#FFFFFF" style={{ fontWeight: "700" }}>
            {hasDynamicTitle ? title : t(title)}
          </AppText>

          {focus ? (
            <View style={{ gap: 3 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Clock3 size={13} color="#E6FFF1" />
                <AppText variant="meta" color="#FFFFFF" style={{ fontVariant: ["tabular-nums"] }}>
                  {focus.startTime} – {focus.endTime}
                  {focus.isSubstitute ? ` · ${t("Substitute")}` : ""}
                </AppText>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <MapPin size={13} color="#E6FFF1" />
                <AppText variant="meta" color="#FFFFFF">
                  {[focus.className, focus.sectionName, focus.roomCode].filter(Boolean).join(" · ")}
                </AppText>
              </View>
            </View>
          ) : heroState === "NO_ASSIGNMENT" ? (
            <AppText variant="meta" color="#E6FFF1">
              {t("No teaching classes are currently assigned to your account in this session.")}
            </AppText>
          ) : heroState === "HOLIDAY" ? (
            <AppText variant="meta" color="#E6FFF1">
              {t("Holiday — regular classes suspended.")} · {teacherDate(data.todayDate, deviceLocaleTag)}
            </AppText>
          ) : heroState === "UNAVAILABLE" ? null : (
            <AppText variant="meta" color="#FFFFFF">
              {teacherDate(data.todayDate, deviceLocaleTag)}
            </AppText>
          )}

          {data.currentPeriod && data.nextPeriod ? (
            <AppText variant="meta" color="#C6F9DE">
              {t("Next Class")}: {data.nextPeriod.subjectName} · {data.nextPeriod.startTime}
            </AppText>
          ) : null}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/(teacher)/schedule")}
              style={{
                backgroundColor: "#FFFFFF",
                minHeight: 40,
                paddingHorizontal: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                borderRadius: radius.md,
              }}
            >
              <AppText variant="bodyMedium" style={{ flexShrink: 1, fontWeight: "600" }} color="#064C3C">
                {t("View timetable")}
              </AppText>
              <ArrowUpRight size={16} color="#064C3C" />
            </Pressable>

            {isTimetableUnavailable ? (
              <Pressable
                accessibilityRole="button"
                onPress={onRetry}
                style={{
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.45)",
                  backgroundColor: "rgba(255,255,255,0.12)",
                  minHeight: 40,
                  paddingHorizontal: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: radius.md,
                }}
              >
                <AppText variant="bodyMedium" style={{ fontWeight: "600" }} color="#FFFFFF">
                  {t("Retry")}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      {metrics.length > 0 ? (
        <SurfaceGroup>
          <View style={{ flexDirection: "row" }}>
            {metrics.map(({ key, short, label, value }, idx, arr) => {
              const [href, Icon] = links[key];
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${t(label)}, ${value ?? t("Unavailable")}`}
                  onPress={() => router.push(href)}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    gap: 4,
                    paddingVertical: spacing.sm,
                    paddingHorizontal: 4,
                    borderRightWidth: idx < arr.length - 1 ? 1 : 0,
                    borderRightColor: colors.border,
                  }}
                >
                  <Icon size={19} color={colors.accent} />
                  <AppText
                    variant="bodyMedium"
                    style={{ fontWeight: "700", fontVariant: ["tabular-nums"] }}
                  >
                    {value == null ? "—" : String(value).padStart(2, "0")}
                  </AppText>
                  <AppText variant="micro" style={{ textAlign: "center" }}>
                    {t(short)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </SurfaceGroup>
      ) : null}

      {unavailable.length > 0 ? (
        <SectionHeader
          title={t("Some dashboard data is unavailable.")}
          actionLabel={t("Retry")}
          onActionPress={onRetry}
        />
      ) : null}
    </>
  );
}

export function TeacherActions({ data }: { data: TeacherDashboardPayload }) {
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const router = useRouter();
  const { actions } = teacherOverview(data);

  const items = [...actions, { key: "classes" as const, label: "My Classes" }];

  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader
        title={t("Quick actions")}
        actionLabel={t("My Tasks")}
        onActionPress={() => router.push("/(teacher)/tasks")}
      />
      <SurfaceGroup>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {items.map(({ key, label }) => {
            const [href, Icon] = links[key];
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={t(label)}
                onPress={() => router.push(href)}
                style={{
                  width: "33.33%",
                  alignItems: "center",
                  paddingVertical: spacing.sm,
                  paddingHorizontal: 4,
                  gap: 6,
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: radius.md,
                    backgroundColor: colors.accentSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={18} color={colors.accent} />
                </View>
                <AppText variant="micro" style={{ textAlign: "center" }}>
                  {t(label)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </SurfaceGroup>
    </View>
  );
}
