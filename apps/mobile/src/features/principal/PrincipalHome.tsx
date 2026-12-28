import React, { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Megaphone,
  Search,
  Users,
  Wallet,
} from "lucide-react-native";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import { AppText } from "@/design-system";
import { usePrincipalLocale } from "./principal-locale";
import { usePrincipalTheme } from "./PrincipalTheme";
import { PrincipalActionGrid } from "./PrincipalUi";

const forest = "#063E35";
const lime = "#CAF786";
const peach = "#FFB687";
const white = "#F7FFF6";
const pressedStyle = ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.72 : 1 });

export function PrincipalHomeHeader({
  bootstrap,
  onNotifications,
  onWorkspace,
}: {
  bootstrap: MobileBootstrapPayload;
  onNotifications: () => void;
  onWorkspace: () => void;
}) {
  const { t } = usePrincipalLocale();
  const { school, user, academicSession, unreadNotificationCount: unread } = bootstrap;
  const session = academicSession.currentSession?.name;
  const context = [academicSession.isHistorical ? t("Read-only") : t("Principal portal"), session]
    .filter(Boolean)
    .join(" · ");

  return (
    <LeadershipContextBar
      renderControls={({ openContext, search }) => (
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={school.name + ", " + context}
            onPress={openContext}
            style={({ pressed }) => [styles.brand, pressedStyle({ pressed })]}
          >
            {school.logoUrl ? (
              <Image source={{ uri: school.logoUrl }} style={styles.crest} />
            ) : (
              <View style={styles.crest}>
                <BookOpen size={20} color={forest} />
              </View>
            )}
            <View style={styles.flex}>
              <AppText variant="rowTitle" color={white} numberOfLines={2} style={styles.bold}>
                {school.name}
              </AppText>
              <View style={styles.line}>
                <AppText variant="micro" color={white} numberOfLines={2} style={styles.shrink}>
                  {context}
                </AppText>
                <ChevronDown size={13} color={white} />
              </View>
            </View>
          </Pressable>
          {search && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Global Search")}
              onPress={search}
              style={styles.control}
            >
              <Search size={19} color={white} />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Notifications")}
            onPress={onNotifications}
            style={styles.control}
          >
            <Bell size={19} color={white} />
            {unread > 0 && (
              <View style={styles.unread}>
                <AppText color={forest} style={styles.badge} maxFontSizeMultiplier={1.15}>
                  {unread > 99 ? "99+" : unread}
                </AppText>
              </View>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("My Workspace") + ", " + user.fullName}
            onPress={onWorkspace}
            style={styles.control}
          >
            <View style={styles.avatar}>
              <AppText variant="meta" color="#833F11" style={styles.bold}>
                {user.initials || user.fullName.slice(0, 1)}
              </AppText>
            </View>
          </Pressable>
        </View>
      )}
    />
  );
}

type Action = React.ComponentProps<typeof PrincipalActionGrid>["items"][number];
type Metric = { value: number | string; onPress: () => void };
type HomeProps = {
  date: string;
  attendance: Metric & {
    percent: number | null;
    marked?: number;
    unmarked?: number;
    present?: number;
    absent?: number;
    students?: string | number | null;
  };
  approvals: Metric;
  absences: Metric & { uncovered: number };
  plans: Metric;
  classes: Metric;
  teachers?: Metric;
  fees?: Metric;
  actions: Action[];
};

function AttendanceCard({ attendance }: Pick<HomeProps, "attendance">) {
  const { t, language } = usePrincipalLocale();
  const { percent, marked, unmarked, present, absent, students } = attendance;
  const fmt = (count?: number) =>
    count?.toLocaleString(language === "hi" ? "hi-IN" : "en-IN") ?? "—";
  const caption =
    percent === null
      ? unmarked
        ? fmt(unmarked) + " " + t("unmarked")
        : t("Unavailable")
      : marked != null
        ? fmt(marked) + " " + t("marked")
        : t("Attendance");
  const figures = [
    { name: t("Present"), value: fmt(present), color: lime },
    { name: t("Absent"), value: fmt(absent), color: peach },
    { name: t("Unmarked"), value: fmt(unmarked), color: "#BDD1CC" },
  ];
  const length = 2 * Math.PI * 53;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={attendance.onPress}
      style={({ pressed }) => [styles.panel, styles.attendance, pressedStyle({ pressed })]}
    >
      <View style={styles.heading}>
        <AppText variant="sectionTitle" color={white} style={styles.flex}>
          {t("Student attendance")}
        </AppText>
        <View style={styles.jump}>
          <ArrowUpRight color={white} size={18} />
        </View>
      </View>
      <View style={styles.chart}>
        <View style={styles.ring}>
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 120 120"
            style={StyleSheet.absoluteFill}
            accessible={false}
          >
            <Circle
              cx={60}
              cy={60}
              r={53}
              fill="none"
              strokeWidth={11}
              stroke={percent === null ? "#416D62" : peach}
            />
            {percent !== null && percent > 0 && (
              <Circle
                cx={60}
                cy={60}
                r={53}
                fill="none"
                strokeWidth={11}
                stroke={lime}
                transform="rotate(-90 60 60)"
                strokeDasharray={[length, length]}
                strokeDashoffset={length * (1 - Math.min(percent, 100) / 100)}
              />
            )}
          </Svg>
          <AppText color={white} tabular numberOfLines={1} adjustsFontSizeToFit style={styles.rate}>
            {attendance.value}
          </AppText>
          <AppText
            variant="micro"
            color={white}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.caption}
          >
            {caption}
          </AppText>
        </View>
        <View style={styles.flex}>
          {figures.map(({ name, value, color }) => (
            <View key={name} style={styles.figure}>
              <View style={[styles.dot, { backgroundColor: color }]} />
              <AppText variant="meta" color={white} style={styles.flex}>
                {name}
              </AppText>
              <AppText variant="rowTitle" color={white} tabular>
                {value}
              </AppText>
            </View>
          ))}
          {students != null && (
            <View style={[styles.figure, styles.total]}>
              <AppText variant="meta" color={white} style={styles.flex}>
                {t("Total students")}
              </AppText>
              <AppText variant="rowTitle" color={white} tabular>
                {students}
              </AppText>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const shortcuts = [
  { id: "tt", label: "Timetable", Icon: CalendarDays },
  { id: "notices", label: "Notices", Icon: Megaphone },
  { id: "exams", label: "Exams", Icon: ClipboardList },
  { id: "cal", label: "Calendar", Icon: CalendarRange },
];

export function PrincipalHomeSummary({
  date,
  attendance,
  approvals,
  absences,
  plans,
  classes,
  teachers,
  fees,
  actions,
}: HomeProps) {
  const { colors } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const [expanded, setExpanded] = useState(false);
  const card = { backgroundColor: colors.surface, borderColor: colors.border };
  const tasks = actions.find((action) => action.id === "tasks");
  const quick = shortcuts.flatMap((item) => {
    const action = actions.find((a) => a.id === item.id);
    return action ? [{ ...item, onPress: action.onPress }] : [];
  });
  const remaining = actions.filter(
    (action) => action !== tasks && !quick.some((item) => item.id === action.id),
  );
  const rows = [
    {
      ...approvals,
      label: t("Pending approvals"),
      hint: t("Review requests"),
      bg: "#FFEAD2",
      ink: "#92420A",
    },
    {
      ...absences,
      label: t("Absent teachers"),
      bg: "#FFE3E4",
      ink: "#B12033",
      hint: absences.uncovered
        ? t("Uncovered periods") + " · " + absences.uncovered
        : t("Coverage stable"),
    },
    {
      ...plans,
      label: t("Lesson plans"),
      hint: t("Waiting for review"),
      bg: "#EEE8FF",
      ink: "#5B39BB",
    },
  ];
  const metrics = [
    ...(fees ? [{ ...fees, label: t("Fees collected"), Icon: Wallet }] : []),
    { ...classes, label: t("Classes today"), Icon: CalendarDays },
    ...(teachers ? [{ ...teachers, label: t("Teachers"), Icon: Users }] : []),
  ];
  return (
    <View style={styles.summary}>
      <View style={styles.heading}>
        <AppText
          variant="screenTitle"
          accessibilityRole="header"
          color={colors.textPrimary}
          style={styles.flex}
        >
          {t("Today at school")}
        </AppText>
        <AppText variant="meta" color={colors.textSecondary}>
          {date}
        </AppText>
      </View>
      <View style={styles.lead}>
        <AttendanceCard attendance={attendance} />
        <View style={[styles.panel, styles.actions, card]}>
          <View style={styles.heading}>
            <AppText variant="sectionTitle" color={colors.textPrimary} style={styles.flex}>
              {t("Action centre")}
            </AppText>
            {tasks && (
              <Pressable
                accessibilityRole="button"
                onPress={tasks.onPress}
                hitSlop={6}
                style={styles.line}
              >
                <AppText variant="meta" color={colors.primary}>
                  {tasks.title}
                </AppText>
                {tasks.badge != null && (
                  <AppText variant="micro" color={colors.primary}>
                    {tasks.badge}
                  </AppText>
                )}
                <ArrowUpRight size={15} color={colors.primary} />
              </Pressable>
            )}
          </View>
          {rows.map((row, index) => (
            <Pressable
              key={row.label}
              accessibilityRole="button"
              onPress={row.onPress}
              style={({ pressed }) => [
                styles.actionRow,
                { borderTopColor: colors.border, borderTopWidth: index ? 1 : 0 },
                pressedStyle({ pressed }),
              ]}
            >
              <View style={[styles.count, { backgroundColor: row.bg }]}>
                <AppText variant="sectionTitle" color={row.ink} tabular>
                  {row.value}
                </AppText>
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyMedium" color={colors.textPrimary}>
                  {row.label}
                </AppText>
                <AppText variant="meta" color={colors.textSecondary}>
                  {row.hint}
                </AppText>
              </View>
              <ChevronRight color={colors.textMuted} size={16} />
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.tiles}>
        {metrics.map(({ label, Icon, onPress, value }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            onPress={onPress}
            style={({ pressed }) => [styles.metric, card, pressedStyle({ pressed })]}
          >
            <Icon size={18} color={colors.primary} />
            <AppText variant="micro" color={colors.textSecondary}>
              {label}
            </AppText>
            <AppText variant="screenTitle" color={colors.textPrimary} tabular style={styles.value}>
              {value}
            </AppText>
          </Pressable>
        ))}
      </View>
      {(quick.length > 0 || remaining.length > 0) && (
        <View style={styles.quick}>
          <View style={styles.heading}>
            <AppText variant="sectionTitle" color={colors.textPrimary}>
              {t("Quick access")}
            </AppText>
            {remaining.length > 0 && quick.length > 0 && (
              <Pressable
                accessibilityRole="button"
                  accessibilityLabel={t("Quick access") + ", " + t(expanded ? "Show less" : "View all")}
                accessibilityState={{ expanded }}
                onPress={() => setExpanded(!expanded)}
                hitSlop={6}
                style={styles.line}
              >
                <AppText variant="meta" color={colors.primary}>
                  {t(expanded ? "Show less" : "View all")}
                </AppText>
                {expanded ? (
                  <ChevronDown size={15} color={colors.primary} />
                ) : (
                  <ArrowRight size={15} color={colors.primary} />
                )}
              </Pressable>
            )}
          </View>
          {quick.length > 0 && (
            <View style={styles.tiles}>
              {quick.map(({ id, label, Icon, onPress }) => (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  onPress={onPress}
                  style={({ pressed }) => [styles.shortcut, card, pressedStyle({ pressed })]}
                >
                  <Icon size={18} color={colors.primary} />
                  <AppText variant="micro" align="center" color={colors.textPrimary}>
                    {t(label)}
                  </AppText>
                </Pressable>
              ))}
            </View>
          )}
          {(expanded || !quick.length) && <PrincipalActionGrid items={remaining} />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  bold: { fontWeight: "700" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: forest,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  brand: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: 6,
    minHeight: 48,
  },
  crest: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: lime,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FFE0BB",
    alignItems: "center",
    justifyContent: "center",
  },
  control: { width: 44, minHeight: 48, alignItems: "center", justifyContent: "center" },
  unread: {
    position: "absolute",
    top: 2,
    right: 1,
    minWidth: 16,
    paddingHorizontal: 3,
    borderRadius: 10,
    backgroundColor: lime,
    alignItems: "center",
  },
  badge: { fontSize: 10, lineHeight: 16, fontWeight: "700" },
  summary: { gap: 12 },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  line: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 20 },
  lead: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  panel: { flexGrow: 1, flexShrink: 1, flexBasis: 310, paddingHorizontal: 14, borderRadius: 19 },
  attendance: { backgroundColor: forest, paddingVertical: 12, gap: 5, justifyContent: "center" },
  jump: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#659187",
    alignItems: "center",
    justifyContent: "center",
  },
  chart: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    gap: "6%",
    paddingHorizontal: 4,
  },
  ring: {
    position: "relative",
    width: "42%",
    maxWidth: 136,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  rate: { fontSize: 23, lineHeight: 29, fontWeight: "700", letterSpacing: -0.7, maxWidth: "76%" },
  caption: { maxWidth: "70%" },
  figure: { flexDirection: "row", alignItems: "center", minHeight: 31, gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  total: { borderTopWidth: 1, borderColor: "#46766C", marginTop: 3, paddingTop: 3 },
  actions: { paddingVertical: 10, borderWidth: 1, gap: 2 },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 53,
    paddingVertical: 6,
  },
  count: {
    minWidth: 36,
    minHeight: 36,
    paddingHorizontal: 5,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tiles: { flexDirection: "row", gap: 8 },
  metric: { flex: 1, borderWidth: 1, borderRadius: 15, padding: 10, gap: 4 },
  value: { marginTop: "auto", fontSize: 21, lineHeight: 25 },
  quick: { gap: 7 },
  shortcut: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    minHeight: 61,
    borderRadius: 14,
    borderWidth: 1,
    gap: 5,
  },
});
