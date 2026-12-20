import React, { useDeferredValue, useEffect, useState } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState, AppButton, AppHeader, AppScreen, EmptyState, ListRow, ListSkeleton, SearchInput, SurfaceGroup,
} from "@/design-system";
import { libraryPageSize, libraryPath, useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";

interface BookRow {
  id: string;
  title: string;
  authors: { author: { name: string } }[];
  editions: { id: string; editionLabel?: string; isbn13?: string; isbn10?: string; category?: { name: string } }[];
}

export default function LibrarianCatalogScreen() {
  const router = useRouter();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const { t } = useLibraryLocale();
  const { view, manage, scope } = useLibraryAccess();
  const [input, setInput] = useState(q ?? "");
  const search = useDeferredValue(input.trim().slice(0, 100));
  useEffect(() => { if (q) setInput(q); }, [q]);
  const books = useInfiniteQuery({
    queryKey: ["library-mobile", ...scope, "books", search],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) => mobileApi.get<{ books: BookRow[] }>(
      buildQueryPath(libraryPath + "/books", { search: search || undefined, cursor: pageParam, limit: libraryPageSize }),
      { signal },
    ),
    getNextPageParam: ({ books: rows }) => rows.length === libraryPageSize ? rows.at(-1)?.id : undefined,
    enabled: view,
  });
  const rows = books.data?.pages.flatMap((page) => page.books) ?? [];

  return (
    <AppScreen header={<AppHeader title={t("Catalog")} />} refreshing={books.isRefetching}
      onRefresh={view ? () => void books.refetch() : undefined}>
      {!view ? <EmptyState title={t("Library access unavailable")} /> : <>
        <SearchInput value={input} onChangeText={setInput} placeholder={t("Title, author or ISBN")} />
        <AppButton variant="outline" label={t("Find copy")} onPress={() => router.push("/(librarian)/scan" as Href)} />
        {manage ? <AppButton variant="outline" label={t("Add book")} onPress={() => router.push("/(librarian)/book-edit" as Href)} /> : null}
        {books.isPending ? <ListSkeleton rows={6} /> : null}
        {books.isError ? <ApiQueryErrorState error={books.error} onRetry={() => void books.refetch()} /> : null}
        {books.isSuccess && !rows.length ? <EmptyState title={t("No books found")} /> : null}
        {rows.length ? <SurfaceGroup>
          {rows.map((book, index) => <ListRow key={book.id} title={book.title}
            subtitle={[book.authors.map((entry) => entry.author.name).join(", "),
              book.editions[0]?.isbn13 ?? book.editions[0]?.isbn10, book.editions[0]?.category?.name].filter(Boolean).join(" · ")}
            showChevron showDivider={index < rows.length - 1}
            onPress={() => router.push({ pathname: "/(librarian)/catalog/[titleId]", params: { titleId: book.id } } as unknown as Href)}
          />)}
        </SurfaceGroup> : null}
        {books.hasNextPage ? <AppButton variant="secondary" label={t("Load more")} loading={books.isFetchingNextPage}
          onPress={() => void books.fetchNextPage()} /> : null}
      </>}
    </AppScreen>
  );
}
