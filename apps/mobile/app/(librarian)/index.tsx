import React from "react";
import { View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, ScanLine } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  AppButton, AppHeader, AppScreen, ApiQueryErrorState, EmptyState, IconButton, ListRow, ListSkeleton,
  MetricTile, SectionHeader, StatusIndicator, SurfaceGroup, useAppTheme,
} from "@/design-system";
import { libraryDate, libraryPath, useLibraries, useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryOffline } from "@/features/librarian/use-library-offline";
import { useLibraryLocale } from "@/features/librarian/library-locale";

interface Overview {
  libraries: number;
  issuedToday: number;
  returnedToday: number;
  activeLoans: number;
  overdueLoans: number;
  dueToday: number;
  availableCopies: number;
  readyReservations: number;
  lostOrDamagedCopies: number;
  recentLoans: { id: string; bookTitle: string; membershipNo: string; status: string; issuedAt: string; returnedAt: string | null }[];
}

export default function LibrarianHomeScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, language } = useLibraryLocale();
  const access = useLibraryAccess();
  const offline = useLibraryOffline();
  const libraries = useLibraries();
  const overview = useQuery({
    queryKey: ["library-mobile", ...access.scope, "overview"],
    queryFn: ({ signal }) => mobileApi.get<{ overview: Overview }>(libraryPath + "/overview", { signal }),
    enabled: access.view,
  });
  const data = overview.data?.overview;
  const locations = libraries.data?.libraries ?? [];
  const context = locations.length === 1 ? locations[0]?.name : access.bootstrap?.branch.currentBranch?.name ?? access.bootstrap?.school.name;

  function scan(mode?: string) {
    router.push({ pathname: "/(librarian)/scan", params: { mode } } as unknown as Href);
  }
  function loans(filter: string) {
    router.push({ pathname: "/(librarian)/loans", params: { filter } } as unknown as Href);
  }

  return (
    <AppScreen
      refreshing={overview.isRefetching || libraries.isRefetching}
      onRefresh={access.view ? () => { void overview.refetch(); void libraries.refetch(); } : undefined}
      header={<AppHeader title={t("Library Desk")} subtitle={context} rightAction={
        <IconButton accessibilityLabel={t("Notifications")} badgeCount={access.bootstrap?.unreadNotificationCount}
          icon={<Bell size={20} color={colors.textPrimary} />} onPress={() =>
            router.push({ pathname: "/(shared)/notifications", params: { category: "library" } })} />
      } />}
    >
      {offline ? <StatusIndicator label={t(data ? "Offline. Showing the last loaded summary." : "Offline. Library summary unavailable.")} tone="warning" /> : null}
      {!access.view || data?.libraries === 0 ? <EmptyState title={t("Library access unavailable")}
        description={t("Ask your school administrator to verify your library access.")} /> : null}
      {overview.isLoading ? <ListSkeleton rows={4} /> : null}
      {overview.isError ? <ApiQueryErrorState error={overview.error} onRetry={() => void overview.refetch()} /> : null}
      {access.view && data?.libraries !== 0 ? <>
        <AppButton label={t("Scan book")} icon={<ScanLine size={22} color={colors.accentForeground} />} onPress={() => scan()} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {access.issue ? <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 136 }}><AppButton variant="outline" label={t("Issue book")} onPress={() => scan("issue")} /></View> : null}
          {access.returns ? <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 136 }}><AppButton variant="outline" label={t("Return book")} onPress={() => scan("return")} /></View> : null}
          {access.issue ? <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 136 }}><AppButton variant="outline" label={t("Renew loan")} onPress={() => scan("renew")} /></View> : null}
          <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 136 }}><AppButton variant="outline" label={t("Find member")} onPress={() => router.push("/(librarian)/members" as Href)} /></View>
        </View>
      </> : null}
      {data && data.libraries > 0 ? <>
        <SectionHeader title={t("Today")} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          <MetricTile label={t("Issued today")} value={data.issuedToday} tone="primary" />
          <MetricTile label={t("Returned today")} value={data.returnedToday} tone="success" />
          <MetricTile label={t("Due today")} value={data.dueToday} tone="accent" />
          <MetricTile label={t("Overdue")} value={data.overdueLoans} tone="warning" />
        </View>
        <SectionHeader title={t("Needs attention")} />
        <SurfaceGroup>
          <ListRow title={t("Due today")} subtitle={String(data.dueToday)} showChevron onPress={() => loans("due")} />
          <ListRow title={t("Overdue")} subtitle={String(data.overdueLoans)} showChevron onPress={() => loans("overdue")} />
          <ListRow title={t("Ready reservations")} subtitle={String(data.readyReservations)} showChevron onPress={() => loans("reservations")} />
          <ListRow title={t("Lost and damaged")} subtitle={String(data.lostOrDamagedCopies)} showChevron showDivider={false}
            onPress={() => router.push({ pathname: "/(librarian)/tools", params: { section: "exceptions" } } as unknown as Href)} />
        </SurfaceGroup>
        <SectionHeader title={t("Recent circulation")} />
        {data.recentLoans.length ? <SurfaceGroup>
          {data.recentLoans.map((loan, index) => <ListRow key={loan.id} title={loan.bookTitle}
            subtitle={[t(loan.status), loan.membershipNo, libraryDate(loan.returnedAt ?? loan.issuedAt, language)].join(" · ")}
            showDivider={index < data.recentLoans.length - 1} />)}
        </SurfaceGroup> : <EmptyState title={t("No circulation yet")} />}
      </> : null}
    </AppScreen>
  );
}
