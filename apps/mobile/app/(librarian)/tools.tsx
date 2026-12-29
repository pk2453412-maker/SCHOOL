import { Alert } from "react-native";
import { Acquisition, useOperation } from "@/features/librarian/Operations";
import React, { useState } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  TextInputField,
  EmptyState,
  ListRow,
  ListSkeleton,
  SectionHeader,
  SelectInput,
  SurfaceGroup,
} from "@/design-system";
import {
  libraryDate,
  libraryPageSize,
  libraryPath,
  useLibraries,
  useLibraryAccess,
} from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";

type Section = "acquisition" | "exceptions" | "locations" | "reports";
type Exception = {
  id: string;
  accessionNumber: string;
  barcode: string;
  status: string;
  edition: { title: { title: string } };
};
const sections = {
  acquisition: "Acquisition",
  exceptions: "Lost and damaged",
  locations: "Shelves and locations",
  reports: "Library reports",
};

export default function LibrarianTools() {
  const { section: param } = useLocalSearchParams<{ section?: Section }>();
  const section = param && Object.hasOwn(sections, param) ? param : "locations";
  const { t } = useLibraryLocale();
  const access = useLibraryAccess();
  const [selected, setSelected] = useState("");
  const libraries = useLibraries();
  const options = libraries.data?.libraries ?? [];
  const libraryId = options.find((library) => library.id === selected)?.id ?? options[0]?.id;
  return (
    <AppScreen header={<AppHeader title={t(sections[section])} showBack />}>
      {!access.view ? (
        <EmptyState title={t("Library access unavailable")} />
      ) : (
        <>
          {libraries.isPending ? <ListSkeleton rows={4} /> : null}
          {libraries.isError ? (
            <ApiQueryErrorState error={libraries.error} onRetry={() => void libraries.refetch()} />
          ) : null}
          {libraries.isSuccess && !libraryId ? (
            <EmptyState title={t("Library access unavailable")} />
          ) : null}
          {libraryId ? (
            <>
              <SelectInput
                label={t("Select library")}
                value={libraryId}
                options={options.map((library) => ({ label: library.name, value: library.id }))}
                onSelect={setSelected}
              />
              {section === "acquisition" ? (
                <Acquisition key={libraryId} library={options.find((l) => l.id === libraryId)!} />
              ) : section === "exceptions" ? (
                <Exceptions key={libraryId} libraryId={libraryId} />
              ) : (
                <Summary key={section + libraryId} libraryId={libraryId} section={section} />
              )}
            </>
          ) : null}
        </>
      )}
    </AppScreen>
  );
}

function Exceptions({ libraryId }: { libraryId: string }) {
  const router = useRouter();
  const { t } = useLibraryLocale();
  const { scope, manage, returns } = useLibraryAccess();
  const action = useOperation();
  const [status, setStatus] = useState("LOST");
  const copies = useInfiniteQuery({
    queryKey: ["library-mobile", ...scope, "exceptions", libraryId, status],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) =>
      mobileApi.get<{ copies: Exception[] }>(
        buildQueryPath(libraryPath + "/copies", {
          libraryId,
          status,
          limit: libraryPageSize,
          cursor: pageParam,
        }),
        { signal },
      ),
    getNextPageParam: ({ copies: rows }) =>
      rows.length === libraryPageSize ? rows.at(-1)?.id : undefined,
  });
  const rows = copies.data?.pages.flatMap((page) => page.copies) ?? [];
  return (
    <>
      {returns ? (
        <AppButton
          label={t("Mark lost")}
          onPress={() =>
            router.push({
              pathname: "/(librarian)/scan",
              params: { mode: "lost" },
            } as unknown as Href)
          }
        />
      ) : null}
      {manage ? (
        <AppButton
          label={t("Report damage")}
          variant="outline"
          onPress={() =>
            router.push({
              pathname: "/(librarian)/scan",
              params: { mode: "damage" },
            } as unknown as Href)
          }
        />
      ) : null}
      <SelectInput
        label={t("Copy condition")}
        value={status}
        options={["LOST", "DAMAGED", "UNDER_REPAIR", "WITHDRAWN"].map((value) => ({
          label: t(value),
          value,
        }))}
        onSelect={setStatus}
      />
      {copies.isPending ? <ListSkeleton rows={4} /> : null}
      {copies.isError ? (
        <ApiQueryErrorState error={copies.error} onRetry={() => void copies.refetch()} />
      ) : null}
      {copies.isSuccess && !rows.length ? (
        <EmptyState title={t("No matching library records")} />
      ) : null}
      {action.feedback}
      {rows.map((row) => (
        <SurfaceGroup key={row.id}>
          <ListRow
            title={row.edition.title.title}
            subtitle={[row.accessionNumber, t(row.status)].join(" · ")}
            showChevron
            onPress={() =>
              router.push({
                pathname: "/(librarian)/scan",
                params: { barcode: row.barcode },
              } as unknown as Href)
            }
          />
          {manage && status !== "WITHDRAWN"
            ? Object.entries({
                AVAILABLE: "Restore copy",
                ...(row.status === "DAMAGED" ? { UNDER_REPAIR: "Repair" } : {}),
                WITHDRAWN: "Withdraw",
              }).map(([next, label]) => (
                <AppButton
                  variant="outline"
                  key={next}
                  disabled={action.disabled}
                  label={t(label)}
                  onPress={() =>
                    Alert.alert(
                      t(label),
                      row.accessionNumber +
                        " · " +
                        t(next) +
                        (next === "AVAILABLE" ? " · " + t("GOOD") : ""),
                      [
                        { text: t("Cancel"), style: "cancel" },
                        {
                          text: t(label),
                          onPress: () =>
                            void action.run(async () => {
                              await mobileApi.patch(libraryPath + "/copies/" + row.id, {
                                status: next,
                                ...(next === "AVAILABLE" ? { condition: "GOOD" } : {}),
                                reason: row.status + " to " + next,
                              });
                              return "Copy updated";
                            }),
                        },
                      ],
                    )
                  }
                />
              ))
            : null}
        </SurfaceGroup>
      ))}
      {copies.hasNextPage ? (
        <AppButton
          variant="secondary"
          label={t("Load more")}
          loading={copies.isFetchingNextPage}
          onPress={() => void copies.fetchNextPage()}
        />
      ) : null}
    </>
  );
}

interface Location {
  key: string;
  rack: string;
  shelf: string;
  total: number;
  available: number;
}
interface Report {
  fromDate: string;
  toDate: string;
  inventory: {
    totalCopies: number;
    available: number;
    onLoan: number;
    lost: number;
    damaged: number;
  };
  circulation: {
    issuedInRange: number;
    returnedInRange: number;
    overdueActive: number;
    popularTitles: { title: string; loans: number }[];
  };
}
function Summary({ libraryId, section }: { libraryId: string; section: "locations" | "reports" }) {
  const { scope, bootstrap } = useLibraryAccess();
  const { t, language } = useLibraryLocale();
  const [fromDate, from] = useState(""),
    [toDate, to] = useState(""),
    [dates, apply] = useState<Record<string, string>>({});
  const action = useOperation(),
    [type, choose] = useState("summary");
  const query = useQuery({
    queryKey: ["library-mobile", ...scope, section, libraryId, dates],
    queryFn: ({ signal }) =>
      mobileApi.get<{ locations?: Location[]; report?: Report }>(
        buildQueryPath(libraryPath + "/" + section, { libraryId, ...dates }),
        { signal },
      ),
  });
  const report = query.data?.report;
  return (
    <>
      {section === "reports" ? (
        <>
          <TextInputField
            label={t("From date") + " (YYYY-MM-DD)"}
            value={fromDate}
            placeholder={report?.fromDate}
            onChangeText={from}
          />
          <TextInputField
            label={t("To date") + " (YYYY-MM-DD)"}
            value={toDate}
            placeholder={report?.toDate}
            onChangeText={to}
          />
          <AppButton
            label={t("Apply dates")}
            onPress={() =>
              apply({ ...(fromDate ? { fromDate } : {}), ...(toDate ? { toDate } : {}) })
            }
          />
          {report && bootstrap?.capabilities.permissions.includes("library.export") ? (
            <>
              <SelectInput
                label={t("Report")}
                value={type}
                onSelect={choose}
                options={Object.entries({
                  summary: "Summary",
                  circulation: "Daily circulation",
                  popular: "Popular titles",
                  categories: "Categories",
                }).map(([value, label]) => ({ label: t(label), value }))}
              />
              {["pdf", "csv"].map((format) => (
                <AppButton
                  key={format}
                  variant="outline"
                  label={t("Download") + " " + format.toUpperCase()}
                  disabled={action.disabled}
                  onPress={() =>
                    void action.run(async () => {
                      const { downloadAuthorizedPrivateDocument, shareDownloadedPrivateFile } =
                        await import("@/storage/file-manager");
                      const mimeType = format === "pdf" ? "application/pdf" : "text/csv",
                        title = "library-" + type + "-" + Date.now();
                      const path = buildQueryPath(libraryPath + "/reports/export", {
                        format,
                        type,
                        libraryId,
                        fromDate: report.fromDate,
                        toDate: report.toDate,
                      });
                      const { localUri } = await downloadAuthorizedPrivateDocument({
                        path,
                        title,
                        mimeType,
                      });
                      return (await shareDownloadedPrivateFile(localUri, mimeType, title))
                        ? ""
                        : "Sharing unavailable";
                    }, false)
                  }
                />
              ))}
            </>
          ) : null}
          {action.feedback}
        </>
      ) : null}
      {query.isPending ? <ListSkeleton rows={5} /> : null}
      {query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : null}
      {query.data?.locations?.length === 0 ? (
        <EmptyState title={t("No matching library records")} />
      ) : null}
      {query.data?.locations?.length ? (
        <SurfaceGroup>
          {query.data.locations.map((row, i, rows) => (
            <ListRow
              key={row.key}
              title={[row.rack, row.shelf].join(" · ")}
              subtitle={t("Available") + " " + row.available + "/" + row.total}
              showDivider={i < rows.length - 1}
            />
          ))}
        </SurfaceGroup>
      ) : null}
      {report ? (
        <>
          <SectionHeader
            title={
              libraryDate(report.fromDate, language) + " – " + libraryDate(report.toDate, language)
            }
          />
          <SurfaceGroup>
            {(
              [
                ["Physical copies", report.inventory.totalCopies],
                ["Available", report.inventory.available],
                ["ON_LOAN", report.inventory.onLoan],
                ["LOST", report.inventory.lost],
                ["DAMAGED", report.inventory.damaged],
                ["Issued", report.circulation.issuedInRange],
                ["RETURNED", report.circulation.returnedInRange],
                ["Overdue", report.circulation.overdueActive],
              ] as const
            ).map(([label, value]) => (
              <ListRow
                key={label}
                title={t(label)}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {value}
                  </AppText>
                }
              />
            ))}
          </SurfaceGroup>
          {report.circulation.popularTitles.length ? (
            <>
              <SectionHeader title={t("Most borrowed")} />
              <SurfaceGroup>
                {report.circulation.popularTitles.map((book, i) => (
                  <ListRow
                    key={book.title + i}
                    title={book.title}
                    trailing={
                      <AppText variant="bodyMedium" tabular>
                        {book.loans}
                      </AppText>
                    }
                  />
                ))}
              </SurfaceGroup>
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}
