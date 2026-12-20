import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  EmptyState,
  ListRow,
  ListSkeleton,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { libraryPath, useLibraries, useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";

interface FinesSummary {
  currencyCode: string;
  postingStatus: "QUOTE_ONLY";
  returnedQuotesTotalMinor: string;
  accruedOverdueTotalMinor: string;
  returnedQuotes: Array<{
    id: string;
    bookTitle: string;
    accessionNumber: string;
    membershipNo: string;
    memberName: string;
    amountMinor: string;
  }>;
  accruedOverdue: Array<{
    id: string;
    bookTitle: string;
    memberName?: string;
    estimatedFineMinor: string;
  }>;
}

export default function LibrarianFinesScreen() {
  const { t } = useLibraryLocale();
  const { scope, view } = useLibraryAccess();
  const { spacing } = useAppTheme();
  const [selected, setSelected] = useState("");
  const libraries = useLibraries();
  const options = libraries.data?.libraries ?? [];
  const libraryId = options.find((library) => library.id === selected)?.id ?? options[0]?.id;
  const fines = useQuery({
    queryKey: ["library-mobile", ...scope, "fines", libraryId],
    queryFn: ({ signal }) =>
      mobileApi.get<FinesSummary>(buildQueryPath(libraryPath + "/fines", { libraryId }), { signal }),
    enabled: view && Boolean(libraryId),
  });
  const data = fines.data;

  return (
    <AppScreen
      header={<AppHeader title={t("Fines and quotes")} showBack />}
      refreshing={fines.isRefetching}
      onRefresh={view && libraryId ? () => void fines.refetch() : undefined}
    >
      {libraries.isLoading || fines.isLoading ? <ListSkeleton rows={5} /> : null}
      {!view || (libraries.isSuccess && !libraryId) ? <EmptyState title={t("Library access unavailable")} /> : null}
      {libraries.isError ? <ApiQueryErrorState error={libraries.error} onRetry={() => void libraries.refetch()} /> : null}
      {libraryId ? <SelectInput label={t("Select library")} value={libraryId} onSelect={setSelected}
        options={options.map((library) => ({ label: library.name, value: library.id }))} /> : null}
      {fines.isError ? <ApiQueryErrorState error={fines.error} onRetry={() => void fines.refetch()} /> : null}
      {data ? (
        <>
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.xs }}>
            <StatusIndicator label={t("Quotes only")} tone="warning" />
            <AppText variant="rowTitle">
              {data.currencyCode} {formatMinor(data.accruedOverdueTotalMinor)}
            </AppText>
            <AppText variant="meta" tone="secondary">{t("Estimated overdue fines")}</AppText>
          </SurfaceGroup>
          {data.accruedOverdue.length ? <SurfaceGroup>
            {data.accruedOverdue.map((row, index) => <ListRow key={row.id}
              title={row.bookTitle} subtitle={row.memberName}
              trailing={<AppText variant="bodyMedium" tabular>{data.currencyCode} {formatMinor(row.estimatedFineMinor)}</AppText>}
              showDivider={index < data.accruedOverdue.length - 1} />)}
          </SurfaceGroup> : null}
          <SectionHeader title={t("Recorded return quotes")} />
          {data.returnedQuotes.length === 0 ? (
            <EmptyState title={t("No matching library records")} />
          ) : (
            <SurfaceGroup>
              {data.returnedQuotes.map((quote, index, rows) => (
                <ListRow
                  key={quote.id}
                  title={quote.bookTitle}
                  subtitle={`${quote.memberName} • ${quote.membershipNo} • ${quote.accessionNumber}`}
                  trailing={<AppText variant="bodyMedium" tabular>{data.currencyCode} {formatMinor(quote.amountMinor)}</AppText>}
                  showDivider={index < rows.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </>
      ) : null}
    </AppScreen>
  );
}

function formatMinor(value: string): string {
  try {
    const minor = BigInt(value);
    const sign = minor < 0n ? "-" : "";
    const absolute = minor < 0n ? -minor : minor;
    return `${sign}${(absolute / 100n).toString()}.${(absolute % 100n).toString().padStart(2, "0")}`;
  } catch {
    return "Unavailable";
  }
}
