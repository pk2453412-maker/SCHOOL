import React, { useState } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { ApiQueryErrorState, AppButton, AppHeader, AppScreen, AppText, EmptyState, ListRow, ListSkeleton, SectionHeader, SelectInput, SurfaceGroup } from "@/design-system";
import { libraryDate, libraryPageSize, libraryPath, useLibraries, useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";

type Section = "exceptions" | "locations" | "reports";
type Exception = { id: string; accessionNumber: string; barcode: string; status: string; edition: { title: { title: string } } };
const sections = { exceptions: "Lost and damaged", locations: "Shelves and locations", reports: "Library reports" };

export default function LibrarianTools() {
  const { section: param } = useLocalSearchParams<{ section?: Section }>();
  const section = param && Object.hasOwn(sections, param) ? param : "locations";
  const { t } = useLibraryLocale();
  const access = useLibraryAccess();
  const [selected, setSelected] = useState("");
  const libraries = useLibraries();
  const options = libraries.data?.libraries ?? [];
  const libraryId = options.find((library) => library.id === selected)?.id ?? options[0]?.id;
  return <AppScreen header={<AppHeader title={t(sections[section])} showBack />}>
    {!access.view ? <EmptyState title={t("Library access unavailable")} /> : <>
      {libraries.isPending ? <ListSkeleton rows={4} /> : null}
      {libraries.isError ? <ApiQueryErrorState error={libraries.error} onRetry={() => void libraries.refetch()} /> : null}
      {libraries.isSuccess && !libraryId ? <EmptyState title={t("Library access unavailable")} /> : null}
      {libraryId ? <>
        <SelectInput label={t("Select library")} value={libraryId}
          options={options.map((library) => ({ label: library.name, value: library.id }))} onSelect={setSelected} />
        {section === "exceptions" ? <Exceptions libraryId={libraryId} /> : <Summary libraryId={libraryId} section={section} />}
      </> : null}
    </>}
  </AppScreen>;
}

function Exceptions({ libraryId }: { libraryId: string }) {
  const router = useRouter();
  const { t } = useLibraryLocale();
  const { scope, manage, returns } = useLibraryAccess();
  const [status, setStatus] = useState("LOST");
  const copies = useInfiniteQuery({
    queryKey: ["library-mobile", ...scope, "exceptions", libraryId, status],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) => mobileApi.get<{ copies: Exception[] }>(buildQueryPath(libraryPath + "/copies", {
      libraryId, status, limit: libraryPageSize, cursor: pageParam,
    }), { signal }),
    getNextPageParam: ({ copies: rows }) => rows.length === libraryPageSize ? rows.at(-1)?.id : undefined,
  });
  const rows = copies.data?.pages.flatMap((page) => page.copies) ?? [];
  return <>
    {returns ? <AppButton label={t("Mark lost")} onPress={() => router.push({ pathname: "/(librarian)/scan", params: { mode: "lost" } } as unknown as Href)} /> : null}
    {manage ? <AppButton label={t("Report damage")} variant="outline" onPress={() => router.push({ pathname: "/(librarian)/scan", params: { mode: "damage" } } as unknown as Href)} /> : null}
    <SelectInput label={t("Copy condition")} value={status}
      options={["LOST", "DAMAGED", "UNDER_REPAIR"].map((value) => ({ label: t(value), value }))} onSelect={setStatus} />
    {copies.isPending ? <ListSkeleton rows={4} /> : null}
    {copies.isError ? <ApiQueryErrorState error={copies.error} onRetry={() => void copies.refetch()} /> : null}
    {copies.isSuccess && !rows.length ? <EmptyState title={t("No matching library records")} /> : null}
    {rows.length ? <SurfaceGroup>{rows.map((row, index) => <ListRow key={row.id} title={row.edition.title.title}
      subtitle={[row.accessionNumber, t(row.status)].join(" · ")} showChevron showDivider={index < rows.length - 1}
      onPress={() => router.push({ pathname: "/(librarian)/scan", params: { barcode: row.barcode } } as unknown as Href)} />)}</SurfaceGroup> : null}
    {copies.hasNextPage ? <AppButton variant="secondary" label={t("Load more")} loading={copies.isFetchingNextPage} onPress={() => void copies.fetchNextPage()} /> : null}
  </>;
}

interface Location { key: string; rack: string; shelf: string; total: number; available: number }
interface Report {
  fromDate: string;
  toDate: string;
  inventory: { totalCopies: number; available: number; onLoan: number; lost: number; damaged: number };
  circulation: { issuedInRange: number; returnedInRange: number; overdueActive: number; popularTitles: { title: string; loans: number }[] };
}
function Summary({ libraryId, section }: { libraryId: string; section: "locations" | "reports" }) {
  const { scope } = useLibraryAccess();
  const { t, language } = useLibraryLocale();
  const query = useQuery({
    queryKey: ["library-mobile", ...scope, section, libraryId],
    queryFn: ({ signal }) => mobileApi.get<{ locations?: Location[]; report?: Report }>(
      buildQueryPath(libraryPath + "/" + section, { libraryId }), { signal },
    ),
  });
  const report = query.data?.report;
  return <>
    {query.isPending ? <ListSkeleton rows={5} /> : null}
    {query.isError ? <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
    {query.data?.locations?.length === 0 ? <EmptyState title={t("No matching library records")} /> : null}
    {query.data?.locations?.length ? <SurfaceGroup>{query.data.locations.map((row, i, rows) => <ListRow key={row.key}
      title={[row.rack, row.shelf].join(" · ")} subtitle={t("Available") + " " + row.available + "/" + row.total}
      showDivider={i < rows.length - 1} />)}</SurfaceGroup> : null}
    {report ? <>
      <SectionHeader title={libraryDate(report.fromDate, language) + " – " + libraryDate(report.toDate, language)} />
      <SurfaceGroup>
        {([
          ["Physical copies", report.inventory.totalCopies], ["Available", report.inventory.available],
          ["ON_LOAN", report.inventory.onLoan], ["LOST", report.inventory.lost], ["DAMAGED", report.inventory.damaged],
          ["Issued", report.circulation.issuedInRange], ["RETURNED", report.circulation.returnedInRange], ["Overdue", report.circulation.overdueActive],
        ] as const).map(([label, value]) => <ListRow key={label} title={t(label)} trailing={<AppText variant="bodyMedium" tabular>{value}</AppText>} />)}
      </SurfaceGroup>
      {report.circulation.popularTitles.length ? <>
        <SectionHeader title={t("Most borrowed")} />
        <SurfaceGroup>{report.circulation.popularTitles.map((book, i) => <ListRow key={book.title + i} title={book.title}
          trailing={<AppText variant="bodyMedium" tabular>{book.loans}</AppText>} />)}</SurfaceGroup>
      </> : null}
    </> : null}
  </>;
}
