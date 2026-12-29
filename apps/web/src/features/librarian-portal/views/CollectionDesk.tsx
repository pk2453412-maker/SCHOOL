"use client";
import "./collection.css";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookMarked,
  ChevronRight,
  Download,
  LibraryBig,
  Plus,
  Search,
  UsersRound,
} from "lucide-react";
import { buildQueryPath } from "@arclivo/api-client";
import {
  bookByline,
  memberDisplay,
  circulationLabel,
  type ShelfBook,
  type ShelfCopy,
  type ShelfMember,
  type BorrowerProfile,
} from "@arclivo/portal-core";
import { libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibrarySkeleton,
  useLibraryT,
} from "../LibrarianPrimitives";
import {
  base,
  BookForm,
  CopyForm,
  LibraryChoice,
  MemberForm,
  useSearchDelay,
} from "./CollectionForms";
import { LibraryCamera } from "../LibraryCamera";

const sections = { catalog: "Books", copies: "Copies", members: "Members" };
export type CollectionSection = keyof typeof sections;
const headings = { catalog: "Book catalog", copies: "Copies", members: "Library members" };
const placeholders = {
  catalog: "Title, author, ISBN or barcode",
  copies: "Title, barcode, accession or shelf",
  members: "Name or member ID",
};
const paths = { catalog: "books", copies: "copies", members: "members" };
type Row = ShelfBook | ShelfMember | ShelfCopy;
type Detail = { bookId: string; copyId?: string } | { memberId: string };
type Props = {
  scope: string;
  permissions: readonly string[];
  section: CollectionSection;
  search?: string;
  titleId?: string;
  libraryId?: string;
};
function download(rows: string[][], name: string) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell ?? "");
          return '"' + (/^[\s]*[=+@-]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "library-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function CollectionDesk(props: Props) {
  const { t } = useLibraryT();
  if (!props.permissions.includes("library.view"))
    return <LibraryEmptyState title={t("Library access unavailable")} />;
  return (
    <Collection
      key={JSON.stringify([
        props.scope,
        props.section,
        props.search,
        props.titleId,
        props.permissions,
      ])}
      {...props}
    />
  );
}
function Collection({
  scope,
  permissions,
  section,
  search: initial = "",
  titleId,
  libraryId: initialLibrary,
}: Props) {
  const { t } = useLibraryT();
  const manage = permissions.includes("library.manage_books");
  const [input, setInput] = useState(initial),
    [selected, setSelected] = useState(initialLibrary ?? "");
  const [detail, setDetail] = useState<Detail | null>(titleId ? { bookId: titleId } : null);
  const [adding, setAdding] = useState(false),
    [note, setNote] = useState("");
  const search = useSearchDelay(input);
  const libraries = useQuery({
    queryKey: ["library-collection", scope, "libraries"],
    queryFn: ({ signal }) =>
      libraryFetch<{ libraries: LibraryRecord[] }>(base + "/libraries", { signal }),
    retry: false,
  });
  const options = libraries.data?.libraries ?? [];
  const libraryId = options.find((l) => l.id === selected)?.id ?? options[0]?.id ?? "";
  const scoped = section !== "catalog";
  const list = useInfiniteQuery({
    queryKey: ["library-collection", scope, section, scoped ? libraryId : null, search],
    queryFn: async ({ pageParam, signal }) => {
      const key = paths[section];
      const data = await libraryFetch<Record<string, Row[]>>(
        buildQueryPath(base + "/" + key, {
          libraryId: scoped ? libraryId : undefined,
          search: search || undefined,
          limit: 25,
          cursor: pageParam,
        }),
        { signal },
      );
      return data[key] ?? [];
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (rows) => (rows.length === 25 ? rows.at(-1)?.id : undefined),
    enabled: (!scoped || !!libraryId) && !detail && !adding,
    retry: false,
  });
  const matchingMembers = useQuery({
    queryKey: ["library-collection", scope, "member-suggestions", libraryId, search],
    queryFn: ({ signal }) =>
      libraryFetch<{ members: ShelfMember[] }>(
        buildQueryPath(base + "/members", { libraryId, search, limit: 3 }),
        { signal },
      ),
    enabled: section === "catalog" && search.length >= 2 && !!libraryId && !detail && !adding,
    retry: false,
    gcTime: 0,
  });
  const rows = list.data?.pages.flat() ?? [];
  const link = (k: CollectionSection) =>
    buildQueryPath("/portal/library/" + k, {
      search: input.trim() || undefined,
      libraryId: libraryId || undefined,
    });
  const close = () => {
    setDetail(null);
    setAdding(false);
    setNote("");
  };
  const common = { scope, manage, libraries: options, libraryId, notify: setNote };
  const form = {
    scope,
    cancel: close,
    saved: (id?: string) => {
      setAdding(false);
      if (id) setDetail(section === "members" ? { memberId: id } : { bookId: id });
      setNote(section === "members" ? "Member saved" : "Book saved");
    },
  };
  const csv = () =>
    download(
      [
        section === "catalog"
          ? ["Title", "Authors", "ISBN", "Available", "Copies"]
          : section === "copies"
            ? ["Title", "Barcode", "Accession", "Rack", "Shelf", "Status"]
            : ["Name", "Membership", "Type", "Status", "Valid until"],
        ...rows.map((r) =>
          "authors" in r
            ? [
                r.title,
                bookByline(r),
                r.editions.map((e) => e.isbn13 || e.isbn10).join(", "),
                String(r.counts.available),
                String(r.counts.total),
              ]
            : "membershipNo" in r
              ? [
                  memberDisplay(r),
                  r.membershipNo,
                  r.memberType,
                  r.status,
                  r.validUntil?.slice(0, 10) ?? "",
                ]
              : [
                  r.edition?.title.title ?? "",
                  r.barcode,
                  r.accessionNumber,
                  r.rack ?? "",
                  r.shelf ?? "",
                  r.status,
                ],
        ),
      ],
      section,
    );
  const title = detail
    ? "memberId" in detail
      ? "Library members"
      : "Book details"
    : headings[section];
  return (
    <div className="bk">
      <header className="bk-line">
        <div className="bk-heading">
          {detail || adding ? (
            titleId ? (
              <Link href={link("catalog")} aria-label={t("Back")}>
                <ArrowLeft />
              </Link>
            ) : (
              <button aria-label={t("Back")} onClick={close}>
                <ArrowLeft size={19} />
              </button>
            )
          ) : section === "members" ? (
            <UsersRound />
          ) : (
            <LibraryBig />
          )}
          <h1>{t(title)}</h1>
        </div>
        {!detail &&
          !adding &&
          manage &&
          (section === "copies" ? (
            <Link className="bk-primary" href={link("catalog")}>
              <Plus size={16} />
              {t("Select book")}
            </Link>
          ) : (
            <button
              className="bk-primary"
              disabled={scoped && !libraryId}
              onClick={() => setAdding(true)}
            >
              <Plus size={16} />
              {t(section === "catalog" ? "Add book" : "Add member")}
            </button>
          ))}
      </header>
      {note && (
        <p className="lc-note" role="status">
          {t(note)}
        </p>
      )}
      {libraries.isError && (
        <LibraryErrorState
          message={libraries.error.message}
          onRetry={() => void libraries.refetch()}
        />
      )}
      {detail ? (
        "bookId" in detail ? (
          <BookPage key={detail.bookId} {...common} id={detail.bookId} focus={detail.copyId} />
        ) : (
          <MemberPage {...common} id={detail.memberId} />
        )
      ) : adding && manage ? (
        section === "members" ? (
          <MemberForm {...form} libraryId={libraryId} />
        ) : (
          <BookForm {...form} />
        )
      ) : (
        <>
          <nav>
            {(Object.keys(sections) as CollectionSection[]).map((k) => (
              <Link key={k} href={link(k)} aria-current={k === section ? "page" : undefined}>
                {t(sections[k])}
              </Link>
            ))}
          </nav>
          <section className="bk-card bk-list">
            <div className="bk-tools">
              <div className="bk-search">
                <Search size={18} />
                <input
                  type="search"
                  aria-label={t("Search")}
                  maxLength={100}
                  placeholder={t(placeholders[section])}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
              </div>
              {scoped && !!options.length && (
                <LibraryChoice libraries={options} value={libraryId} onSelect={setSelected} />
              )}
              <button
                disabled={!rows.length || input.trim() !== search}
                title={t("Export CSV")}
                aria-label={t("Export CSV")}
                onClick={csv}
              >
                <Download size={17} />
              </button>
              {section === "copies" && (
                <Link href="/portal/library/barcodes">{t("Print labels")}</Link>
              )}
            </div>
            {section === "catalog" &&
              search.length >= 2 &&
              input.trim() === search &&
              !!matchingMembers.data?.members.length && (
                <div className="bk-matches">
                  <small>
                    {t("Members")} · {options.find((l) => l.id === libraryId)?.name}
                  </small>
                  {matchingMembers.data.members.map((m) => (
                    <button key={m.id} onClick={() => setDetail({ memberId: m.id })}>
                      {memberDisplay(m)} · {m.membershipNo}
                    </button>
                  ))}
                  <Link href={link("members")}>{t("Search members")}</Link>
                </div>
              )}
            {scoped && !libraryId ? (
              libraries.isPending ? (
                <LibrarySkeleton />
              ) : (
                !libraries.isError && <LibraryEmptyState title={t("No libraries available")} />
              )
            ) : list.isError ? (
              <LibraryErrorState message={list.error.message} onRetry={() => void list.refetch()} />
            ) : input.trim() !== search || list.isPending ? (
              <LibrarySkeleton />
            ) : !rows.length ? (
              <LibraryEmptyState
                title={t(
                  section === "catalog"
                    ? "No books found"
                    : section === "members"
                      ? "No members found"
                      : "No copies",
                )}
              />
            ) : (
              <>
                {rows.map((r) => {
                  const book = "authors" in r ? r : null,
                    person = "membershipNo" in r ? r : null,
                    copy = "barcode" in r ? r : null;
                  const name =
                    book?.title ?? (person ? memberDisplay(person) : copy?.edition?.title.title);
                  const meta = book
                    ? [bookByline(book), book.editions[0]?.category?.name]
                    : person
                      ? [person.membershipNo, circulationLabel(person.memberType, t)]
                      : [copy?.accessionNumber, copy?.barcode];
                  const sub = book
                    ? book.editions
                        .map((e) => e.isbn13 || e.isbn10)
                        .filter(Boolean)
                        .join(", ")
                    : person
                      ? (person.student?.admissionNumber ?? person.employee?.employeeCode)
                      : [copy?.rack, copy?.shelf].filter(Boolean).join(" · ");
                  const status = person?.status ?? copy?.status ?? "";
                  return (
                    <button
                      className="bk-row"
                      key={r.id}
                      onClick={() => {
                        if (person) setDetail({ memberId: person.id });
                        else if (book) setDetail({ bookId: book.id });
                        else if (copy?.edition)
                          setDetail({ bookId: copy.edition.title.id, copyId: copy.id });
                      }}
                    >
                      <span className={person ? "bk-initial" : "bk-spine"}>
                        {person ? name?.[0] : <BookMarked size={19} />}
                      </span>
                      <span className="bk-name">
                        <b>{name}</b>
                        <small>{meta.filter(Boolean).join(" · ")}</small>
                      </span>
                      <small className="bk-info">{sub}</small>
                      <span
                        className={
                          "bk-pill " +
                          ((
                            book
                              ? book.counts.available > 0
                              : ["AVAILABLE", "ACTIVE"].includes(status)
                          )
                            ? ""
                            : "bk-muted")
                        }
                      >
                        {book
                          ? book.counts.available + " / " + book.counts.total + " " + t("Available")
                          : circulationLabel(status, t)}
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  );
                })}
                {list.hasNextPage && (
                  <button
                    className="bk-next"
                    disabled={list.isFetchingNextPage}
                    onClick={() => void list.fetchNextPage()}
                  >
                    {t("Load more")}
                  </button>
                )}
              </>
            )}
          </section>
          {section === "members" && libraryId && (
            <CardReader
              key={libraryId}
              libraryId={libraryId}
              onSelect={(memberId) => setDetail({ memberId })}
            />
          )}
        </>
      )}
    </div>
  );
}
function CardReader({
  libraryId,
  onSelect,
}: {
  libraryId: string;
  onSelect: (id: string) => void;
}) {
  const [code, setCode] = useState("");
  const { t } = useLibraryT();
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  return (
    <div className="bk-reader">
      <LibraryCamera
        kind="card"
        disabled={!!code}
        onCode={async (value) => {
          const controller = new AbortController();
          pending.current = controller;
          setCode(value);
          setError("");
          try {
            const data = await libraryFetch<{ memberId: string }>(base + "/members/scan", {
              signal: controller.signal,
              method: "POST",
              body: { code: value, libraryId },
            });
            if (!controller.signal.aborted) onSelect(data.memberId);
          } catch (err) {
            setError(err instanceof Error ? err.message : t("Unable to complete the request"));
          } finally {
            setCode("");
          }
        }}
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
type DetailProps = {
  id: string;
  manage: boolean;
  scope: string;
  libraries: LibraryRecord[];
  libraryId: string;
  notify: (s: string) => void;
};
function BookPage({
  scope,
  id,
  libraries,
  libraryId,
  manage,
  notify,
  focus,
}: DetailProps & { focus?: string }) {
  const { t } = useLibraryT();
  const [editing, setEdit] = useState<{
    kind: "book" | "copy";
    editionId: string;
    copy?: ShelfCopy;
  } | null>(null);
  const query = useQuery({
    queryKey: ["library-collection", scope, "book", id],
    queryFn: ({ signal }) =>
      libraryFetch<{ book: ShelfBook }>(base + "/books/" + encodeURIComponent(id), { signal }),
    retry: false,
  });
  if (query.isError)
    return <LibraryErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  const book = query.data?.book;
  if (!book) return <LibrarySkeleton />;
  if (editing && manage) {
    const props = {
      scope,
      cancel: () => setEdit(null),
      saved: () => {
        setEdit(null);
        notify(editing.kind === "book" ? "Book saved" : "Copy saved");
      },
    };
    return editing.kind === "book" ? (
      <BookForm
        {...props}
        book={book}
        edition={book.editions.find((e) => e.id === editing.editionId)}
      />
    ) : (
      <CopyForm
        {...props}
        libraries={libraries}
        libraryId={libraryId}
        editionId={editing.editionId}
        copy={editing.copy}
      />
    );
  }
  return (
    <>
      <section className="bk-card bk-hero">
        <div>
          <h2>{book.title}</h2>
          <p>
            {[book.subtitle, bookByline(book), book.language, book.recommendedGrade]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {book.description && <p>{book.description}</p>}
        </div>
        <div className="bk-numbers">
          {[
            [book.counts.total, "Copies"],
            [book.counts.available, "Available"],
            [book.counts.onLoan, "On loan"],
          ].map(([n, label]) => (
            <div key={label}>
              <b>{n}</b>
              <small>{t(String(label))}</small>
            </div>
          ))}
        </div>
      </section>
      {!libraries.length && manage && <p>{t("No libraries available")}</p>}
      {book.editions.map((e, i) => (
        <section key={e.id} className="bk-card">
          <div className="bk-line">
            <div>
              <h2>{e.editionLabel || t("Edition") + " " + (i + 1)}</h2>
              <small>
                {[e.isbn13 || e.isbn10, e.publisherName, e.publicationYear, e.category?.name]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </div>
            {manage && (
              <footer>
                <button
                  onClick={() => {
                    notify("");
                    setEdit({ kind: "book", editionId: e.id });
                  }}
                >
                  {t("Edit book")}
                </button>
                <button
                  className="bk-primary"
                  disabled={!libraries.length}
                  onClick={() => {
                    notify("");
                    setEdit({ kind: "copy", editionId: e.id });
                  }}
                >
                  {t("Add copy")}
                </button>
              </footer>
            )}
          </div>
          {!e.copies?.length && <p>{t("No copies")}</p>}
          {e.copies?.map((c) => (
            <div key={c.id} className={"bk-line bk-copy " + (c.id === focus ? "bk-focus" : "")}>
              <div className="bk-name">
                <b>
                  {c.accessionNumber} · {c.barcode}
                </b>
                <small>
                  {[c.library?.name, c.rack, c.shelf, circulationLabel(c.condition, t)]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </div>
              <span className="bk-pill">{circulationLabel(c.status, t)}</span>
              {manage && (
                <button
                  onClick={() => {
                    notify("");
                    setEdit({ kind: "copy", editionId: e.id, copy: c });
                  }}
                >
                  {t("Edit copy")}
                </button>
              )}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
function MemberPage({ scope, id, libraryId, manage, notify }: DetailProps) {
  const { t } = useLibraryT();
  const [editing, setEdit] = useState<BorrowerProfile | null>(null);
  const query = useQuery({
    queryKey: ["library-collection", scope, "member", id],
    queryFn: ({ signal }) =>
      libraryFetch<BorrowerProfile>(base + "/members/" + encodeURIComponent(id), { signal }),
    retry: false,
  });
  if (query.isError)
    return <LibraryErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  if (!query.data) return <LibrarySkeleton />;
  const { member: m, policy, eligibility, loans, reservations } = query.data;
  if (editing && manage)
    return (
      <MemberForm
        scope={scope}
        profile={editing}
        libraryId={libraryId}
        cancel={() => setEdit(null)}
        saved={() => {
          setEdit(null);
          notify("Member saved");
        }}
      />
    );
  return (
    <>
      <section className="bk-card">
        <div className="bk-line">
          <div>
            <h2>{m.displayName}</h2>
            <p>
              {[m.membershipNo, m.identityCode, circulationLabel(m.memberType, t), m.libraryName]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <span className="bk-pill">{circulationLabel(m.status, t)}</span>
          {manage && (
            <button
              onClick={() => {
                notify("");
                setEdit(query.data ?? null);
              }}
            >
              {t("Edit member")}
            </button>
          )}
        </div>
        <p>
          {t("Valid from")} {m.validFrom}{" "}
          {m.validUntil && " · " + t("Valid until") + " " + m.validUntil}
        </p>
        <div className="bk-numbers">
          {[
            [eligibility.activeLoanCount, "Active borrowing"],
            [eligibility.overdueCount, "Overdue loans"],
            [eligibility.remainingCapacity ?? "—", "Remaining capacity"],
          ].map(([n, k]) => (
            <div key={k}>
              <b>{n}</b>
              <small>{t(String(k))}</small>
            </div>
          ))}
        </div>
        <h3>{t("Borrowing policy")}</h3>
        <p>
          {policy
            ? [
                t("Loan limit") + " " + policy.maxLoans,
                t("Loan days") + " " + policy.loanDays,
                t("Renewal limit") + " " + policy.maxRenewals,
              ].join(" · ")
            : t("No active borrowing policy")}
        </p>
      </section>
      <div className="bk-columns">
        {[
          loans.map((r) => ({
            ...r,
            detail: r.accessionNumber + " · " + t("Due date") + " " + r.dueAt.slice(0, 10),
          })),
          reservations.map((r) => ({ ...r, detail: "" })),
        ].map((rows, i) => (
          <section className="bk-card" key={i}>
            <h2>{t(i ? "Reservations" : "Circulation history")}</h2>
            {!rows.length && <p>{t("No matching library records")}</p>}
            {rows.map((r) => (
              <div key={r.id} className="bk-line bk-copy">
                <div className="bk-name">
                  <b>{r.title}</b>
                  {r.detail && <small>{r.detail}</small>}
                </div>
                <span className="bk-pill">{circulationLabel(r.status, t)}</span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
