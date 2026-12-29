import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { SvgXml } from "react-native-svg";
import {
  libraryDeskDate,
  libraryDeskLogo,
  type LibraryOverview,
} from "@arclivo/portal-core";
import {
  Bell,
  ScanLine,
  LogOut,
  RotateCcw,
  RefreshCw,
  Users,
  CircleAlert,
  BookmarkCheck,
  TriangleAlert,
  ChevronRight,
} from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  Avatar,
  AppHeader,
  AppScreen,
  ApiQueryErrorState,
  EmptyState,
  IconButton,
  ListRow,
  ListSkeleton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  libraryDate,
  libraryPath,
  useLibraries,
  useLibraryAccess,
} from "@/features/librarian/library-api";
import { useLibraryOffline } from "@/features/librarian/use-library-offline";
import { useLibraryLocale } from "@/features/librarian/library-locale";

export default function LibrarianHomeScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t, language } = useLibraryLocale();
  const access = useLibraryAccess();
  const offline = useLibraryOffline();
  const libraries = useLibraries();
  const overview = useQuery({
    queryKey: ["library-mobile", ...access.scope, "overview"],
    queryFn: ({ signal }) =>
      mobileApi.get<{ overview: LibraryOverview }>(libraryPath + "/overview", { signal }),
    enabled: access.view,
    refetchInterval: offline ? false : 60_000,
  });
  const data = access.view && (!overview.isError || offline) ? overview.data?.overview : undefined;
  const name = access.bootstrap?.user.fullName ?? "";
  const dark = colors.scheme === "dark";
  const green = dark ? "#9de4c0" : "#145a46";
  const accent = dark ? "#234034" : "#e4f0e8";
  const date = data
    ? libraryDeskDate(
        {
          asOf: data.asOf ?? new Date(overview.dataUpdatedAt).toISOString(),
          timezone: data.timezone || access.bootstrap?.school.timezone || "UTC",
        },
        language,
      )
    : null;
  const locations = libraries.data?.libraries ?? [];
  const context =
    locations.length === 1
      ? locations[0]?.name
      : (access.bootstrap?.branch.currentBranch?.name ?? access.bootstrap?.school.name);

  function scan(mode?: string) {
    router.push({ pathname: "/(librarian)/scan", params: { mode } } as unknown as Href);
  }
  function loans(filter: string) {
    router.push({ pathname: "/(librarian)/loans", params: { filter } } as unknown as Href);
  }

  return (
    <AppScreen
      contentStyle={{ gap: 14 }}
      refreshing={overview.isRefetching || libraries.isRefetching}
      onRefresh={
        access.view
          ? () => {
              void overview.refetch();
              void libraries.refetch();
            }
          : undefined
      }
      header={
        <AppHeader
          title={t("Library Desk")}
          subtitle={context}
          leftSlot={<SvgXml xml={libraryDeskLogo} width={31} height={31} color={green} />}
          rightAction={
            <View style={styles.inline}>
              <IconButton
                accessibilityLabel={t("Notifications")}
                badgeCount={access.bootstrap?.unreadNotificationCount}
                icon={<Bell size={20} color={colors.textPrimary} />}
                onPress={() =>
                  router.push({
                    pathname: "/(shared)/notifications",
                    params: { category: "library" },
                  })
                }
              />
              {name ? <Avatar name={name} size={32} /> : null}
            </View>
          }
        />
      }
    >
      {offline ? (
        <StatusIndicator
          label={t(
            data
              ? "Offline. Showing the last loaded summary."
              : "Offline. Library summary unavailable.",
          )}
          tone="warning"
        />
      ) : null}
      {!access.view || data?.libraries === 0 ? (
        <EmptyState
          title={t("Library access unavailable")}
          description={t("Ask your school administrator to verify your library access.")}
        />
      ) : null}
      {access.view && overview.isLoading ? <ListSkeleton rows={4} /> : null}
      {access.view && overview.isError && !offline ? (
        <ApiQueryErrorState error={overview.error} onRetry={() => void overview.refetch()} />
      ) : null}
      {data && data.libraries > 0 && date ? (
        <>
          <View style={[styles.welcome, { backgroundColor: accent }]}>
            <Text style={{ fontSize: 12, color: green }}>{date.date}</Text>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
              {t(date.greeting)}
              {name ? "," : ""}
            </Text>
            {name ? (
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {name.trim().split(/\s+/)[0]}
              </Text>
            ) : null}
            <Pressable accessibilityRole="button" style={styles.scan} onPress={() => scan("copy")}>
              <ScanLine size={20} color="#fff" />
              <Text style={styles.scanText}>{t("Scan book")}</Text>
            </Pressable>
          </View>
          <View style={styles.shortcuts}>
            {(
              [
                [
                  access.issue,
                  "Issue",
                  "Issue book",
                  LogOut,
                  colors.info,
                  colors.infoSoft,
                  () => scan("issue"),
                ],
                [
                  access.returns,
                  "Return",
                  "Return book",
                  RotateCcw,
                  green,
                  accent,
                  () => scan("return"),
                ],
                [
                  access.issue,
                  "Renew",
                  "Renew loan",
                  RefreshCw,
                  colors.warningText,
                  colors.warningSoft,
                  () => scan("renew"),
                ],
                [
                  true,
                  "Members",
                  "Find member",
                  Users,
                  dark ? "#d5b8ff" : "#7253a6",
                  dark ? "#3a2e51" : "#efeafb",
                  () => router.push("/(librarian)/members" as Href),
                ],
              ] as const
            ).map(([allowed, label, description, Icon, color, backgroundColor, onPress]) =>
              allowed ? (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  accessibilityLabel={t(description)}
                  onPress={onPress}
                  style={styles.shortcut}
                >
                  <View style={[styles.icon, { backgroundColor }]}>
                    <Icon size={21} color={color} />
                  </View>
                  <Text
                    style={{
                      fontSize: 12,
                      textAlign: "center",
                      fontWeight: "500",
                      color: colors.textPrimary,
                    }}
                  >
                    {t(label)}
                  </Text>
                </Pressable>
              ) : null,
            )}
          </View>
          <View style={[styles.inline, { justifyContent: "space-between" }]}>
            <Text style={[styles.heading, { color: colors.textPrimary }]}>{t("Today")}</Text>
            <Pressable
              accessibilityRole="button"
              style={[styles.inline, { minHeight: 44 }]}
              onPress={() => loans("history")}
            >
              <Text style={{ color: green, fontWeight: "600" }}>{t("All loans")}</Text>
              <ChevronRight size={16} color={green} />
            </Pressable>
          </View>
          <View
            style={[styles.totals, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            {(
              [
                ["Issued", data.issuedToday, colors.textPrimary],
                ["Returned", data.returnedToday, green],
                ["Due today", data.dueToday, colors.warningText],
              ] as const
            ).map(([label, value, color], i) => (
              <View
                key={label}
                style={[styles.total, { borderLeftWidth: i ? 1 : 0, borderColor: colors.divider }]}
              >
                <Text style={{ fontSize: 23, fontWeight: "600", color }}>{value ?? "—"}</Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: "center" }}>
                  {t(label)}
                </Text>
              </View>
            ))}
          </View>
          <Text style={[styles.heading, { color: colors.textPrimary }]}>
            {t("Needs attention")}
          </Text>
          <SurfaceGroup>
            {(
              [
                [
                  "Overdue books",
                  data.overdueLoans,
                  CircleAlert,
                  colors.error,
                  colors.errorSoft,
                  () => loans("overdue"),
                ],
                [
                  "Ready for pickup",
                  data.readyReservations,
                  BookmarkCheck,
                  green,
                  accent,
                  () => loans("reservations"),
                ],
                [
                  "Lost and damaged",
                  data.lostOrDamagedCopies,
                  TriangleAlert,
                  colors.warningText,
                  colors.warningSoft,
                  () =>
                    router.push({
                      pathname: "/(librarian)/tools",
                      params: { section: "exceptions" },
                    } as unknown as Href),
                ],
              ] as const
            ).map(([label, count, Icon, color, backgroundColor, onPress]) => (
              <ListRow
                key={label}
                title={t(label)}
                showChevron
                showDivider
                onPress={onPress}
                leading={
                  <View style={{ backgroundColor, padding: 6, borderRadius: 8 }}>
                    <Icon size={17} color={color} />
                  </View>
                }
                trailing={<Text style={{ fontWeight: "600", color }}>{count ?? "—"}</Text>}
              />
            ))}
            <ListRow
              title={t("Due today")}
              trailing={<Text style={{ color: colors.warningText }}>{data.dueToday}</Text>}
              showChevron
              showDivider={false}
              onPress={() => loans("due")}
            />
          </SurfaceGroup>
          <SectionHeader title={t("Recent circulation")} />
          {data.recentLoans.length ? (
            <SurfaceGroup>
              {data.recentLoans.map((loan, index) => (
                <ListRow
                  key={loan.id}
                  title={loan.bookTitle}
                  subtitle={[
                    t(loan.status),
                    loan.membershipNo,
                    libraryDate(loan.returnedAt ?? loan.issuedAt, language, data.timezone),
                  ].join(" · ")}
                  showDivider={index < data.recentLoans.length - 1}
                  onPress={() => loans("history")}
                />
              ))}
            </SurfaceGroup>
          ) : (
            <EmptyState title={t("No circulation yet")} />
          )}
        </>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: "row", alignItems: "center", gap: 5 },
  welcome: { borderRadius: 17, padding: 16, gap: 4, overflow: "hidden" },
  title: {
    fontSize: 25,
    lineHeight: 29,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    letterSpacing: -0.6,
  },
  scan: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 9,
    minHeight: 44,
    maxWidth: "100%",
    borderRadius: 10,
    backgroundColor: "#145a46",
    marginTop: 6,
  },
  scanText: { fontSize: 13, color: "#fff", flexShrink: 1, fontWeight: "600" },
  shortcuts: { flexDirection: "row", gap: 5 },
  shortcut: { flex: 1, alignItems: "center", gap: 6 },
  icon: { height: 45, width: 45, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  heading: { fontWeight: "600", fontSize: 17 },
  totals: { flexDirection: "row", borderRadius: 17, borderWidth: 1, paddingVertical: 14 },
  total: { flex: 1, alignItems: "center", gap: 3 },
});
