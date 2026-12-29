"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import {
  copyChanges,
  deskConditions,
  membershipPayload,
  membershipKinds,
  membershipStates,
  circulationLabel,
  normalizeLibraryScan,
  type LibraryCandidate,
  type CandidatePage,
  type ShelfBook,
  type ShelfEdition,
  type ShelfCopy,
  type BorrowerProfile,
} from "@arclivo/portal-core";
import { libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import { LibraryErrorState, LibrarySkeleton, useLibraryT } from "../LibrarianPrimitives";
export const base = "/api/v1/school/library";
type Props = { scope: string; cancel: () => void; saved: (id?: string) => void };
export function useSearchDelay(input: string) {
  const [value, setValue] = useState(input.trim());
  useEffect(() => {
    const timer = setTimeout(() => setValue(input.trim()), 250);
    return () => clearTimeout(timer);
  }, [input]);
  return value;
}
const field = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
function Entry({
  title,
  children,
  submit,
  save,
  cancel,
  done,
  disabled = false,
}: {
  title: string;
  children: ReactNode;
  submit: (data: FormData) => Promise<string | undefined>;
  save: string;
  cancel: () => void;
  done: Props["saved"];
  disabled?: boolean;
}) {
  const { t } = useLibraryT();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const client = useQueryClient();
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current || disabled) return;
    if (!navigator.onLine) {
      setError(t("Offline. Reconnect to continue."));
      return;
    }
    const data = new FormData(e.currentTarget);
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const id = await submit(data);
      void client.invalidateQueries({ queryKey: ["library-collection"] });
      void client.invalidateQueries({ queryKey: ["desk-members"] });
      done(id);
    } catch (err) {
      setError(t(err instanceof Error ? err.message : "Unable to complete the request"));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <form className="bk-card bk-edit" onSubmit={send}>
      <h2>{t(title)}</h2>
      <fieldset disabled={busy}>{children}</fieldset>
      {error && (
        <p className="lc-warning" role="alert">
          {error}
        </p>
      )}
      <footer>
        <button type="button" disabled={busy} onClick={cancel}>
          {t("Cancel")}
        </button>
        <button disabled={disabled || busy} className="bk-primary" type="submit">
          {t(busy ? "Saving…" : save)}
        </button>
      </footer>
    </form>
  );
}
export function LibraryChoice({
  libraries,
  value,
  onSelect,
}: {
  libraries: LibraryRecord[];
  value: string;
  onSelect?: (id: string) => void;
}) {
  const { t } = useLibraryT();
  return (
    <label>
      {t("Library")}
      <select
        name="libraryId"
        required
        {...(onSelect
          ? { value, onChange: (e) => onSelect(e.target.value) }
          : { defaultValue: value })}
      >
        {libraries.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function BookForm({
  scope,
  cancel,
  saved,
  book,
  edition,
}: { book?: ShelfBook; edition?: ShelfEdition } & Props) {
  const { t } = useLibraryT();
  const categories = useQuery({
    queryKey: ["library-collection", scope, "categories"],
    queryFn: ({ signal }) =>
      libraryFetch<{ categories: { id: string; name: string }[] }>(base + "/categories", {
        signal,
      }),
    retry: false,
  });
  return (
    <Entry
      title={book ? "Edit book" : "Add book"}
      save="Save book"
      cancel={cancel}
      done={saved}
      submit={async (data) => {
        const isbn = field(data, "isbn");
        if (isbn && !normalizeLibraryScan(isbn, "isbn")) throw new Error("Check the ISBN");
        const authorNames = field(data, "authors")
          .split("\n")
          .map((a) => a.trim())
          .filter(Boolean);
        const title = field(data, "title");
        if (!title) throw new Error("Enter a book title");
        const optional = (key: string) => field(data, key) || (book ? null : undefined);
        const body = {
          title,
          authorNames,
          subtitle: optional("subtitle"),
          language: optional("language"),
          recommendedGrade: optional("grade"),
          description: optional("description"),
          ...(!book || edition
            ? {
                editionId: edition?.id,
                ...(data.has("category") &&
                field(data, "category") !== (edition?.category?.id ?? "")
                  ? { categoryId: field(data, "category") || null }
                  : {}),
                editionLabel: optional("edition"),
                publisherName: optional("publisher"),
                publicationYear: Number(field(data, "year")) || null,
                isbn: isbn || null,
              }
            : {}),
        };
        if (book) {
          await libraryFetch(base + "/books/" + book.id, { method: "PATCH", body });
          return book.id;
        }
        return (
          await libraryFetch<{ edition: { titleId: string } }>(base + "/books", {
            method: "POST",
            body,
          })
        ).edition.titleId;
      }}
    >
      <label className="bk-wide">
        {t("Book title")}
        <input name="title" required maxLength={240} defaultValue={book?.title} />
      </label>
      <label>
        {t("Subtitle")}
        <input name="subtitle" maxLength={240} defaultValue={book?.subtitle ?? ""} />
      </label>
      <label>
        {t("Authors, one per line")}
        <textarea
          rows={2}
          name="authors"
          defaultValue={book?.authors.map((a) => a.author.name).join("\n")}
        />
      </label>
      <label>
        {t("Language")}
        <input name="language" maxLength={40} defaultValue={book?.language ?? ""} />
      </label>
      <label>
        {t("Recommended grade")}
        <input name="grade" maxLength={80} defaultValue={book?.recommendedGrade ?? ""} />
      </label>
      {(!book || edition) && (
        <>
          <label>
            ISBN
            <input
              name="isbn"
              maxLength={24}
              defaultValue={edition?.isbn13 ?? edition?.isbn10 ?? ""}
            />
          </label>
          <label>
            {t("Edition")}
            <input name="edition" maxLength={80} defaultValue={edition?.editionLabel ?? ""} />
          </label>
          <label>
            {t("Publisher")}
            <input name="publisher" maxLength={160} defaultValue={edition?.publisherName ?? ""} />
          </label>
          <label>
            {t("Publication year")}
            <input
              type="number"
              min={1000}
              max={9999}
              name="year"
              defaultValue={edition?.publicationYear ?? ""}
            />
          </label>
          {categories.isError ? (
            <LibraryErrorState
              message={categories.error.message}
              onRetry={() => void categories.refetch()}
            />
          ) : (
            categories.data && (
              <label>
                {t("Category")}
                <select defaultValue={edition?.category?.id ?? ""} name="category">
                  <option value="">{t("No category")}</option>
                  {edition?.category &&
                    !categories.data.categories.some((c) => c.id === edition.category?.id) && (
                      <option value={edition.category.id}>{edition.category.name}</option>
                    )}
                  {categories.data.categories.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )
          )}
        </>
      )}
      <label className="bk-wide">
        {t("Description")}
        <textarea name="description" maxLength={5000} defaultValue={book?.description ?? ""} />
      </label>
    </Entry>
  );
}
export function CopyForm({
  copy,
  libraries,
  libraryId,
  editionId,
  cancel,
  saved,
}: { copy?: ShelfCopy; libraries: LibraryRecord[]; libraryId: string; editionId: string } & Props) {
  const { t } = useLibraryT();
  const [generate, setGenerate] = useState(false);
  const fixed = copy && !["AVAILABLE", "DAMAGED"].includes(copy.status);
  return (
    <Entry
      title={copy ? "Edit copy" : "Add copy"}
      save={generate ? "Add copies" : "Save copy"}
      cancel={cancel}
      done={saved}
      submit={async (data) => {
        const rack = field(data, "rack"),
          shelf = field(data, "shelf"),
          condition = field(data, "condition") || copy?.condition || "GOOD";
        if (copy)
          await libraryFetch(base + "/copies/" + copy.id, {
            method: "PATCH",
            body: copyChanges(copy, rack, shelf, condition),
          });
        else {
          const body = { libraryId: field(data, "libraryId"), editionId, condition, rack, shelf };
          if (generate)
            await libraryFetch(base + "/copies/bulk", {
              method: "POST",
              body: {
                ...body,
                quantity: Number(field(data, "quantity")),
                accessionPrefix: field(data, "prefix"),
              },
            });
          else
            await libraryFetch(base + "/copies", {
              method: "POST",
              body: {
                ...body,
                barcode: field(data, "barcode"),
                accessionNumber: field(data, "accession"),
              },
            });
        }
        return undefined;
      }}
    >
      {copy ? (
        <strong className="bk-wide">
          {copy.accessionNumber} · {copy.barcode}
        </strong>
      ) : (
        <>
          <LibraryChoice libraries={libraries} value={libraryId} />
          <label>
            {t("Generate labels")}
            <input
              type="checkbox"
              checked={generate}
              onChange={(e) => setGenerate(e.target.checked)}
            />
          </label>
          {generate ? (
            <>
              <label>
                {t("Quantity")}
                <input name="quantity" type="number" min={1} max={100} required defaultValue={1} />
              </label>
              <label>
                {t("Prefix")}
                <input name="prefix" required maxLength={20} defaultValue="LIB" />
              </label>
            </>
          ) : (
            <>
              <label>
                {t("Accession number")}
                <input name="accession" maxLength={64} required />
              </label>
              <label>
                {t("Barcode")}
                <input name="barcode" maxLength={100} required />
              </label>
            </>
          )}
        </>
      )}
      <label>
        {t("Rack")}
        <input name="rack" maxLength={80} defaultValue={copy?.rack ?? ""} />
      </label>
      <label>
        {t("Shelf")}
        <input name="shelf" maxLength={80} defaultValue={copy?.shelf ?? ""} />
      </label>
      <label>
        {t("Copy condition")}
        <select disabled={!!fixed} name="condition" defaultValue={copy?.condition ?? "GOOD"}>
          {deskConditions.map((c) => (
            <option value={c} key={c}>
              {circulationLabel(c, t)}
            </option>
          ))}
        </select>
      </label>
    </Entry>
  );
}
export function MemberForm({
  scope,
  libraryId,
  profile,
  cancel,
  saved,
}: { profile?: BorrowerProfile; libraryId: string } & Props) {
  const { t } = useLibraryT();
  const member = profile?.member;
  const version = useRef(member?.updatedAt);
  const [kind, setKind] = useState("STUDENT"),
    [input, setInput] = useState("");
  const [person, choose] = useState<LibraryCandidate | null>(null);
  const search = useSearchDelay(input);
  const people = useInfiniteQuery({
    queryKey: ["library-collection", scope, "people", libraryId, kind, search],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) =>
      libraryFetch<CandidatePage>(
        buildQueryPath(base + "/members/candidates", {
          libraryId,
          memberType: kind,
          search,
          cursor: pageParam,
        }),
        { signal },
      ),
    enabled: !member && !person && search.length >= 2,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    retry: false,
    gcTime: 0,
  });
  const matches = people.data?.pages.flatMap((p) => p.candidates) ?? [];
  return (
    <Entry
      title={member ? "Edit member" : "New membership"}
      save="Save member"
      cancel={cancel}
      done={saved}
      disabled={!member && !person}
      submit={async (data) => {
        const body = membershipPayload(
          {
            membershipNo: field(data, "number"),
            validFrom: field(data, "from"),
            validUntil: field(data, "until"),
            status: field(data, "status"),
          },
          member
            ? { updatedAt: version.current! }
            : { libraryId, memberType: kind, personId: person?.id ?? "" },
        );
        return (
          await libraryFetch<{ member: { id: string } }>(
            base + "/members" + (member ? "/" + member.id : ""),
            { method: member ? "PATCH" : "POST", body },
          )
        ).member.id;
      }}
    >
      {member ? (
        <>
          <strong>{member.displayName}</strong>
          <label>
            {t("Status")}
            <select name="status" defaultValue={member.status}>
              {membershipStates.map((s) => (
                <option key={s} value={s}>
                  {circulationLabel(s, t)}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : person ? (
        <div className="bk-wide bk-line">
          <strong>
            {person.name} · {person.code}
          </strong>
          <button type="button" onClick={() => choose(null)}>
            {t("Change person")}
          </button>
        </div>
      ) : (
        <>
          <label>
            {t("Member type")}
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setInput("");
              }}
            >
              {membershipKinds.map((s) => (
                <option key={s} value={s}>
                  {circulationLabel(s, t)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Search people")}
            <input
              type="search"
              placeholder={t("Name, admission or employee number")}
              maxLength={100}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </label>
          <div className="bk-wide bk-people">
            {search.length < 2 ? (
              <small>{t("Type at least two characters")}</small>
            ) : people.isError ? (
              <LibraryErrorState
                message={people.error.message}
                onRetry={() => void people.refetch()}
              />
            ) : input.trim() !== search || people.isPending ? (
              <LibrarySkeleton rows={2} />
            ) : matches.length ? (
              matches.map((p) => (
                <button key={p.id} type="button" onClick={() => choose(p)}>
                  {p.name} · {p.code}
                </button>
              ))
            ) : (
              t("No matching people")
            )}
            {people.hasNextPage && (
              <button
                type="button"
                disabled={people.isFetching}
                onClick={() => void people.fetchNextPage()}
              >
                {t("Load more")}
              </button>
            )}
          </div>
        </>
      )}
      {(member || person) && (
        <>
          <label>
            {t("Membership number")}
            <input name="number" required maxLength={64} defaultValue={member?.membershipNo} />
          </label>
          <label>
            {t("Valid from")}
            <input
              type="date"
              name="from"
              required
              defaultValue={member?.validFrom ?? people.data?.pages[0]?.schoolDate}
            />
          </label>
          <label>
            {t("Valid until")}
            <input type="date" name="until" defaultValue={member?.validUntil ?? ""} />
          </label>
        </>
      )}
    </Entry>
  );
}
