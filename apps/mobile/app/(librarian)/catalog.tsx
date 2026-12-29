import React, { useDeferredValue, useState } from "react";
import { View, Pressable } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { bookByline, circulationLabel, type ShelfBook, type ShelfCopy } from "@arclivo/portal-core";
import { mobileApi } from "@/api/session-client";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ApiQueryErrorState,
  EmptyState,
  ListRow,
  ListSkeleton,
  SearchInput,
  SelectInput,
  SurfaceGroup,
  StatusIndicator,
} from "@/design-system";
import {
  libraryPageSize,
  libraryPath,
  useLibraryAccess,
  useLibraries,
} from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";
import { DeskButton } from "@/features/librarian/CollectionEditors";

export default function Catalog() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const { scope } = useLibraryAccess();
  return <CatalogList key={JSON.stringify([scope, q])} initial={q ?? ""} />;
}
function CatalogList({ initial }: { initial: string }) {
  const router = useRouter();
  const { view, manage, scope } = useLibraryAccess();
  const { t } = useLibraryLocale();
  const [input, setInput] = useState(initial);
  const [copies, setCopies] = useState(false);
  const [selected, setSelected] = useState("");
  const libraries = useLibraries();
  const options = libraries.data?.libraries ?? [];
  const libraryId = options.find((l) => l.id === selected)?.id ?? options[0]?.id;
  const search = useDeferredValue(input.trim().slice(0, 100));
  const list = useInfiniteQuery({
    queryKey: [
      "library-mobile",
      ...scope,
      copies ? "copies" : "books",
      copies ? libraryId : null,
      search,
    ],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ signal, pageParam }) => {
      const params = { cursor: pageParam, limit: libraryPageSize, search: search || undefined };
      if (copies)
        return (
          await mobileApi.get<{ copies: ShelfCopy[] }>(
            buildQueryPath(libraryPath + "/copies", { ...params, libraryId }),
            { signal },
          )
        ).copies;
      return (
        await mobileApi.get<{ books: ShelfBook[] }>(
          buildQueryPath(libraryPath + "/books", params),
          { signal },
        )
      ).books;
    },
    getNextPageParam: (rows) => (rows.length === libraryPageSize ? rows.at(-1)?.id : undefined),
    enabled: view && (!copies || !!libraryId),
  });
  const rows = list.data?.pages.flat() ?? [];
  return (
    <AppScreen
      header={<AppHeader title={t("Book catalog")} />}
      refreshing={list.isRefetching}
      onRefresh={view && (!copies || libraryId) ? () => void list.refetch() : undefined}
    >
      {!view ? (
        <EmptyState title={t("Library access unavailable")} />
      ) : (
        <>
          <View
            style={{
              flexDirection: "row",
              backgroundColor: "#e5eee9",
              borderRadius: 17,
              padding: 4,
            }}
          >
            {["Books", "Copies", "Members"].map((label, i) => {
              const active = i === (copies ? 1 : 0);
              return (
                <Pressable
                  key={label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() =>
                    i === 2
                      ? router.push({
                          pathname: "/(librarian)/members",
                          params: { q: input.trim(), libraryId },
                        } as Href)
                      : setCopies(i === 1)
                  }
                  style={{
                    flex: 1,
                    minHeight: 42,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: active ? "#145a46" : "transparent",
                    borderRadius: 14,
                  }}
                >
                  <AppText variant="body" color={active ? "#ffffff" : "#234c40"}>
                    {t(label)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <SearchInput
            value={input}
            onChangeText={(v) => setInput(v.slice(0, 100))}
            placeholder={t(
              copies ? "Title, barcode, accession or shelf" : "Title, author, ISBN or barcode",
            )}
          />
          {copies && libraryId ? (
            <SelectInput
              label={t("Library")}
              options={options.map((l) => ({ label: l.name, value: l.id }))}
              value={libraryId}
              onSelect={setSelected}
            />
          ) : null}
          {manage && !copies ? (
            <DeskButton
              label={t("Add book")}
              onPress={() => router.push("/(librarian)/book-edit" as Href)}
            />
          ) : null}
          <AppButton
            variant="outline"
            label={t("Find copy")}
            onPress={() =>
              router.push({ pathname: "/(librarian)/scan", params: { mode: "copy" } } as Href)
            }
          />
          {copies && !libraryId ? (
            libraries.isError ? (
              <ApiQueryErrorState
                error={libraries.error}
                onRetry={() => void libraries.refetch()}
              />
            ) : libraries.isPending ? (
              <ListSkeleton rows={2} />
            ) : (
              <EmptyState title={t("No libraries available")} />
            )
          ) : list.isError ? (
            <ApiQueryErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : list.isPending || input.trim() !== search ? (
            <ListSkeleton rows={4} />
          ) : rows.length ? (
            <SurfaceGroup style={{ borderRadius: 17 }}>
              {rows.map((row, i) => {
                const book = "authors" in row ? row : null;
                const copy = "barcode" in row ? row : null;
                const id = book?.id ?? copy?.edition?.title.id;
                return (
                  <ListRow
                    key={row.id}
                    title={book?.title ?? copy?.edition?.title.title ?? ""}
                    subtitle={
                      book
                        ? [
                            bookByline(book),
                            book.editions[0]?.category?.name,
                            book.editions[0]?.isbn13 ?? book.editions[0]?.isbn10,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : [copy?.accessionNumber, copy?.barcode, copy?.rack, copy?.shelf]
                            .filter(Boolean)
                            .join(" · ")
                    }
                    trailing={
                      <StatusIndicator
                        label={
                          book
                            ? book.counts.available +
                              " / " +
                              book.counts.total +
                              " " +
                              t("Available")
                            : circulationLabel(copy!.status, t)
                        }
                        tone={
                          (book ? book.counts.available > 0 : copy?.status === "AVAILABLE")
                            ? "success"
                            : "neutral"
                        }
                      />
                    }
                    showChevron
                    showDivider={i < rows.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(librarian)/catalog/[titleId]",
                        params: { titleId: id, copyId: copy?.id },
                      } as Href)
                    }
                  />
                );
              })}
            </SurfaceGroup>
          ) : (
            <EmptyState title={t(copies ? "No copies" : "No books found")} />
          )}
          {list.hasNextPage ? (
            <AppButton
              label={t("Load more")}
              variant="secondary"
              loading={list.isFetchingNextPage}
              onPress={() => void list.fetchNextPage()}
            />
          ) : null}
        </>
      )}
    </AppScreen>
  );
}
