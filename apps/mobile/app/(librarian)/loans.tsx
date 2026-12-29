import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState, AppButton, AppHeader, AppScreen, EmptyState, FilterChip, ListRow,
  ListSkeleton, StatusIndicator, SurfaceGroup, useAppTheme,
} from "@/design-system";
import { libraryToday, libraryDate, libraryPageSize, libraryPath, useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";
import { Reservations } from "@/features/librarian/Operations";

const filters = { active: "Active loans", due: "Due today", overdue: "Overdue", history: "Circulation history", reservations: "Reservations" } as const;
type Filter = keyof typeof filters;
const filterKeys = Object.keys(filters) as Filter[];
interface LoanRow {
  id: string;
  status: string;
  dueAt: string;
  returnedAt?: string | null;
  member: { membershipNo: string };
  copy: { barcode: string; edition: { title: { title: string } } };
}

export default function LibrarianLoansScreen() {
  const { filter } = useLocalSearchParams<{ filter?: Filter }>();
  const { t } = useLibraryLocale();
  return <LoansDesk key={filter ?? "active"} initial={filter && filterKeys.includes(filter) ? filter : "active"} title={t("Loans")} />;
}

function LoansDesk({ initial, title }: { initial: Filter; title: string }) {
  const router = useRouter();
  const { t, language } = useLibraryLocale();
  const { spacing } = useAppTheme();
  const { view, scope, bootstrap } = useLibraryAccess();
  const [filter, setFilter] = useState(initial);
  const loans = useInfiniteQuery({
    queryKey: ["library-mobile", ...scope, "loans", filter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => mobileApi.get<{ loans: LoanRow[] }>(buildQueryPath(libraryPath + "/loans", {
      status: filter === "active" ? "ACTIVE" : undefined,
      dueToday: filter === "due" ? "true" : undefined,
      overdue: filter === "overdue" ? "true" : undefined,
      limit: libraryPageSize,
      cursor: pageParam,
    }), { signal }),
    getNextPageParam: ({ loans: rows }) => rows.length === libraryPageSize ? rows.at(-1)?.id : undefined,
    enabled: view && filter !== "reservations",
  });
  const today = libraryToday(bootstrap?.school.timezone);
  const rows = loans.data?.pages.flatMap((page) => page.loans) ?? [];
  return (
    <AppScreen header={<AppHeader title={title} />} refreshing={loans.isRefetching}
      onRefresh={view && filter !== "reservations" ? () => void loans.refetch() : undefined}>
      {!view ? <EmptyState title={t("Library access unavailable")} /> : <>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          {filterKeys.map((key) => <FilterChip key={key} label={t(filters[key])} selected={key === filter} onPress={() => setFilter(key)} />)}
        </View>
        {filter === "reservations" ? <Reservations /> : <>
          {loans.isPending ? <ListSkeleton rows={6} /> : null}
          {loans.isError ? <ApiQueryErrorState error={loans.error} onRetry={() => void loans.refetch()} /> : null}
          {loans.isSuccess && !rows.length ? <EmptyState title={t("No matching library records")} /> : null}
          {rows.length ? <SurfaceGroup>
            {rows.map((loan, index) => {
              const overdue = loan.status === "ACTIVE" && loan.dueAt.slice(0, 10) < today;
              return <ListRow key={loan.id} title={loan.copy.edition.title.title}
                subtitle={[loan.member.membershipNo, loan.copy.barcode, libraryDate(loan.returnedAt ?? loan.dueAt, language, loan.returnedAt ? bootstrap?.school.timezone : "UTC")].join(" · ")}
                trailing={<StatusIndicator label={t(overdue ? "Overdue" : loan.status)} tone={overdue ? "error" : "neutral"} />}
                showChevron={loan.status === "ACTIVE"} showDivider={index < rows.length - 1}
                onPress={loan.status === "ACTIVE" ? () => router.push({ pathname: "/(librarian)/scan", params: { barcode: loan.copy.barcode } } as unknown as Href) : undefined}
              />;
            })}
          </SurfaceGroup> : null}
          {loans.hasNextPage ? <AppButton variant="secondary" label={t("Load more")} loading={loans.isFetchingNextPage}
            onPress={() => void loans.fetchNextPage()} /> : null}
        </>}
      </>}
    </AppScreen>
  );
}
