import { DeskButton } from "@/features/librarian/CollectionEditors";
import { useLibraryOffline } from "@/features/librarian/use-library-offline";
import React, { useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  EmptyState,
  ListSkeleton,
  SelectInput,
  TextInputField,
} from "@/design-system";
import { invalidateLibrary, libraryPath, useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";
import { normalizeLibraryScan } from "@/features/librarian/scan-input";

interface Edition {
  id: string;
  category?: { id: string } | null;
  isbn13?: string;
  isbn10?: string;
  publisherName?: string;
  editionLabel?: string;
  publicationYear?: number | null;
}
interface Book {
  title: string;
  language?: string;
  subtitle?: string;
  description?: string;
  recommendedGrade?: string;
  authors: { author: { name: string } }[];
  editions: Edition[];
}

export default function LibrarianBookEditor() {
  const { titleId, editionId } = useLocalSearchParams<{ titleId?: string; editionId?: string }>();
  const { view, manage, scope } = useLibraryAccess();
  const { t } = useLibraryLocale();
  const book = useQuery({
    queryKey: ["library-mobile", ...scope, "title", titleId],
    queryFn: ({ signal }) =>
      mobileApi.get<{ book: Book }>(libraryPath + "/books/" + encodeURIComponent(titleId ?? ""), {
        signal,
      }),
    enabled: view && manage && Boolean(titleId),
  });
  return (
    <AppScreen header={<AppHeader title={t(titleId ? "Edit book" : "Add book")} showBack />}>
      {view && manage ? (
        <>
          {titleId && book.isPending ? <ListSkeleton rows={5} /> : null}
          {book.isError ? (
            <ApiQueryErrorState error={book.error} onRetry={() => void book.refetch()} />
          ) : null}
          {!titleId || book.data ? (
            <Editor
              key={[...scope, titleId, editionId].join(":")}
              titleId={titleId}
              book={book.data?.book}
              editionId={editionId}
            />
          ) : null}
        </>
      ) : (
        <EmptyState title={t("Library access unavailable")} />
      )}
    </AppScreen>
  );
}

function Editor({
  titleId,
  book,
  editionId,
}: {
  titleId?: string;
  book?: Book;
  editionId?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { scope } = useLibraryAccess();
  const { t } = useLibraryLocale();
  const edition = book?.editions.find((item) => item.id === editionId);
  const offline = useLibraryOffline();
  const [subtitle, setSubtitle] = useState(book?.subtitle ?? "");
  const [description, setDescription] = useState(book?.description ?? "");
  const [grade, setGrade] = useState(book?.recommendedGrade ?? "");
  const [year, setYear] = useState(edition?.publicationYear?.toString() ?? "");
  const [title, setTitle] = useState(book?.title ?? "");
  const [authors, setAuthors] = useState(
    book?.authors.map((entry) => entry.author.name).join("\n") ?? "",
  );
  const [language, setLanguage] = useState(book?.language ?? "");
  const [isbn, setIsbn] = useState(edition?.isbn13 || edition?.isbn10 || "");
  const [label, setLabel] = useState(edition?.editionLabel ?? "");
  const [publisher, setPublisher] = useState(edition?.publisherName ?? "");
  const [category, setCategory] = useState(edition?.category?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const canEditEdition = !titleId || Boolean(edition);
  const categories = useQuery({
    queryKey: ["library-mobile", ...scope, "categories"],
    queryFn: ({ signal }) =>
      mobileApi.get<{ categories: { id: string; name: string; isActive: boolean }[] }>(
        libraryPath + "/categories",
        { signal },
      ),
    enabled: canEditEdition,
  });
  const normalized = isbn.trim() ? normalizeLibraryScan(isbn, "isbn") : null;
  const authorNames = authors
    .split("\n")
    .map((name) => name.trim())
    .filter(Boolean);
  const valid =
    !offline &&
    (!year || /^[1-9][0-9]{3}$/.test(year)) &&
    title.trim() &&
    (!isbn.trim() || normalized) &&
    authorNames.length <= 20 &&
    authorNames.every((entry) => entry.length <= 160);

  async function save() {
    if (!valid || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const titleFields = {
        title: title.trim(),
        subtitle: subtitle.trim() || (book ? null : undefined),
        description: description.trim() || (book ? null : undefined),
        recommendedGrade: grade.trim() || (book ? null : undefined),
        language: language.trim() || undefined,
        ...(authors !== (book?.authors.map((entry) => entry.author.name).join("\n") ?? "")
          ? { authorNames }
          : {}),
      };
      const editionFields = {
        ...(!edition || normalized !== (edition.isbn13 || edition.isbn10 || null)
          ? { isbn: normalized }
          : {}),
        publisherName: publisher.trim() || (titleId ? null : undefined),
        editionLabel: label.trim() || (titleId ? null : undefined),
        publicationYear: year ? Number(year) : null,
        ...(!edition || category !== (edition.category?.id ?? "")
          ? { categoryId: category || null }
          : {}),
      };
      if (titleId) {
        await mobileApi.patch(libraryPath + "/books/" + encodeURIComponent(titleId), {
          ...titleFields,
          language: language.trim() || null,
          ...(edition ? { editionId: edition.id, ...editionFields } : {}),
        });
      } else {
        await mobileApi.post(libraryPath + "/books", { ...titleFields, ...editionFields });
      }
      invalidateLibrary(qc);
      if (router.canGoBack()) router.back();
      else router.replace("/(librarian)/catalog" as never);
    } catch (caught) {
      setError(caught);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <TextInputField
        label={t("Book title")}
        value={title}
        onChangeText={setTitle}
        maxLength={240}
      />
      <TextInputField
        label={t("Subtitle")}
        value={subtitle}
        onChangeText={setSubtitle}
        maxLength={240}
      />
      <TextInputField
        label={t("Recommended grade")}
        value={grade}
        onChangeText={setGrade}
        maxLength={80}
      />
      <TextInputField
        label={t("Description")}
        value={description}
        onChangeText={setDescription}
        maxLength={5000}
        multiline
      />
      <TextInputField
        label={t("Authors, one per line")}
        value={authors}
        onChangeText={setAuthors}
        multiline
        maxLength={3219}
      />
      <TextInputField
        label={t("Language")}
        value={language}
        onChangeText={setLanguage}
        maxLength={40}
      />
      {canEditEdition ? (
        <>
          <TextInputField
            label={t("ISBN")}
            value={isbn}
            onChangeText={setIsbn}
            maxLength={24}
            error={isbn.trim() && !normalized ? t("Check the ISBN") : undefined}
          />
          <TextInputField
            label={t("Publication year")}
            value={year}
            onChangeText={setYear}
            keyboardType="number-pad"
            maxLength={4}
          />
          <TextInputField
            label={t("Edition")}
            value={label}
            onChangeText={setLabel}
            maxLength={80}
          />
          <TextInputField
            label={t("Publisher")}
            value={publisher}
            onChangeText={setPublisher}
            maxLength={160}
          />
          {categories.isError ? (
            <ApiQueryErrorState
              error={categories.error}
              onRetry={() => void categories.refetch()}
            />
          ) : null}
          {categories.isSuccess ? (
            <SelectInput
              label={t("Category")}
              value={category}
              onSelect={setCategory}
              options={[
                { label: t("No category"), value: "" },
                ...categories.data.categories
                  .filter((item) => item.isActive !== false || item.id === category)
                  .map((item) => ({ label: item.name, value: item.id })),
              ]}
            />
          ) : null}
        </>
      ) : null}
      {error ? <ApiQueryErrorState error={error} /> : null}
      {!valid && authorNames.length > 20 ? (
        <AppText variant="body">{t("Enter up to 20 authors.")}</AppText>
      ) : null}
      {offline ? <AppText variant="body">{t("Offline. Reconnect to continue.")}</AppText> : null}
      <DeskButton
        label={t(busy ? "Saving…" : "Save book")}
        disabled={!valid || busy}
        onPress={() => void save()}
      />
    </>
  );
}
