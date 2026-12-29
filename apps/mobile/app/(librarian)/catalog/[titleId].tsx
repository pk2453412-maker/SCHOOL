import React from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  EmptyState,
  ListRow,
  ListSkeleton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";

import { type ShelfCopy, circulationLabel } from "@arclivo/portal-core";
import { CopyEditor, DeskButton } from "@/features/librarian/CollectionEditors";
interface EditionDetail {
  id: string;
  editionLabel?: string | null;
  isbn13?: string | null;
  isbn10?: string | null;
  publisherName?: string | null;
  publicationYear?: number | null;
  category?: { name?: string } | null;
  copies?: ShelfCopy[];
}

interface BookDetail {
  id: string;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  language?: string | null;
  authors?: Array<{ author?: { name?: string } }>;
  editions?: EditionDetail[];
  counts?: {
    total: number;
    available: number;
    onLoan: number;
    reserved: number;
    damagedOrRepair: number;
    lost: number;
  };
}

export default function LibrarianBookDetailScreen() {
  const { scope } = useLibraryAccess();
  const { titleId, copyId } = useLocalSearchParams<{ titleId: string; copyId?: string }>();
  return <TitleWorkspace key={JSON.stringify([scope, titleId, copyId])} />;
}
function TitleWorkspace() {
  const router = useRouter();
  const { titleId, copyId } = useLocalSearchParams<{ titleId: string; copyId?: string }>();
  const [edit, setEdit] = React.useState<{ editionId: string; copy?: ShelfCopy } | null>(null);
  const { spacing } = useAppTheme();
  const { t } = useLibraryLocale();
  const { view, manage, scope } = useLibraryAccess();
  const bookQuery = useQuery({
    queryKey: ["library-mobile", ...scope, "title", titleId],
    queryFn: ({ signal }) =>
      mobileApi.get<{ book: BookDetail }>(
        `/api/v1/school/library/books/${encodeURIComponent(titleId)}`,
        { signal },
      ),
    enabled: view && Boolean(titleId),
  });
  const book = view ? bookQuery.data?.book : undefined;

  return (
    <AppScreen
      header={<AppHeader title={book?.title ?? t("Book details")} showBack />}
      refreshing={bookQuery.isRefetching}
      onRefresh={view && titleId ? () => void bookQuery.refetch() : undefined}
    >
      {bookQuery.isLoading ? <ListSkeleton rows={7} /> : null}
      {bookQuery.isError ? (
        <ApiQueryErrorState error={bookQuery.error} onRetry={() => void bookQuery.refetch()} />
      ) : null}
      {!bookQuery.isLoading && !bookQuery.isError && !book ? (
        <EmptyState
          title="Book not found"
          description="This catalog record may have been removed or is not available to this school."
        />
      ) : null}
      {book && edit && manage ? (
        <CopyEditor
          key={edit.copy?.id ?? edit.editionId}
          editionId={edit.editionId}
          copy={edit.copy}
          close={() => setEdit(null)}
        />
      ) : book ? (
        <View style={{ gap: spacing.lg }}>
          {manage ? (
            <AppButton
              variant="outline"
              label={t("Edit book")}
              onPress={() =>
                router.push({ pathname: "/(librarian)/book-edit", params: { titleId } } as never)
              }
            />
          ) : null}
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm, borderRadius: 17 }}>
            {book.subtitle ? <AppText variant="rowTitle">{book.subtitle}</AppText> : null}
            <AppText variant="body" tone="secondary">
              {(book.authors ?? [])
                .map((entry) => entry.author?.name)
                .filter(Boolean)
                .join(", ") || "Author not recorded"}
            </AppText>
            {book.description ? (
              <AppText variant="body" tone="secondary">
                {book.description}
              </AppText>
            ) : null}
            <AppText variant="meta" tone="secondary">
              {[
                book.language,
                `${book.counts?.available ?? 0} of ${book.counts?.total ?? 0} copies available`,
              ]
                .filter(Boolean)
                .join(" • ")}
            </AppText>
          </SurfaceGroup>

          <SectionHeader title={t("Copy availability")} />
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.xs }}>
            <Count label={t("Available")} value={book.counts?.available} />
            <Count label={t("ON_LOAN")} value={book.counts?.onLoan} />
            <Count label={t("RESERVED")} value={book.counts?.reserved} />
            <Count label={t("Damaged or repair")} value={book.counts?.damagedOrRepair} />
            <Count label={t("LOST")} value={book.counts?.lost} />
          </SurfaceGroup>

          {(book.editions ?? []).map((edition) => (
            <View key={edition.id} style={{ gap: spacing.sm }}>
              <SectionHeader title={edition.editionLabel || t("Edition")} />
              {manage ? (
                <AppButton
                  variant="outline"
                  label={t("Edit edition")}
                  onPress={() =>
                    router.push({
                      pathname: "/(librarian)/book-edit",
                      params: { titleId, editionId: edition.id },
                    } as never)
                  }
                />
              ) : null}
              <SurfaceGroup>
                <ListRow
                  title="ISBN"
                  subtitle={edition.isbn13 || edition.isbn10 || "Not recorded"}
                />
                <ListRow
                  title={t("Publisher")}
                  subtitle={
                    [edition.publisherName, edition.publicationYear].filter(Boolean).join(" • ") ||
                    "Not recorded"
                  }
                  showDivider={false}
                />
              </SurfaceGroup>
              <SectionHeader title={t("Physical copies")} />
              {manage ? (
                <DeskButton
                  label={t("Add copy")}
                  onPress={() => setEdit({ editionId: edition.id })}
                />
              ) : null}
              {(edition.copies ?? []).length ? (
                <SurfaceGroup>
                  {(edition.copies ?? []).map((copy, index, copies) => (
                    <View
                      key={copy.id}
                      style={
                        copyId === copy.id
                          ? { borderLeftWidth: 4, borderLeftColor: "#145a46" }
                          : undefined
                      }
                    >
                      <ListRow
                        title={copy.accessionNumber || copy.barcode || "Unnumbered copy"}
                        subtitle={[copy.barcode, copy.library?.name, copy.shelf, copy.rack]
                          .filter(Boolean)
                          .join(" • ")}
                        trailing={
                          <StatusIndicator
                            label={circulationLabel(copy.status, t)}
                            tone={
                              copy.status === "AVAILABLE"
                                ? "success"
                                : copy.status === "ON_LOAN"
                                  ? "warning"
                                  : "neutral"
                            }
                          />
                        }
                        showChevron={Boolean(copy.barcode)}
                        onPress={
                          copy.barcode
                            ? () =>
                                router.push({
                                  pathname: "/(librarian)/scan",
                                  params: { barcode: copy.barcode },
                                } as never)
                            : undefined
                        }
                        showDivider={index < copies.length - 1}
                      />
                      {manage ? (
                        <AppButton
                          variant="outline"
                          label={t("Edit copy")}
                          onPress={() => setEdit({ editionId: edition.id, copy })}
                        />
                      ) : null}
                    </View>
                  ))}
                </SurfaceGroup>
              ) : (
                <EmptyState
                  title="No physical copies"
                  description="This edition has no inventory copies recorded."
                />
              )}
            </View>
          ))}
        </View>
      ) : null}
    </AppScreen>
  );
}

function Count({ label, value }: { label: string; value?: number }) {
  if (value === undefined) return null;
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
      <AppText variant="body" tone="secondary">
        {label}
      </AppText>
      <AppText variant="bodyMedium" tabular>
        {value}
      </AppText>
    </View>
  );
}
