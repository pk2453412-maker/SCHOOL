"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookMarked,
  Check,
  CircleCheck,
  History,
  Keyboard,
  Search,
  UserRound,
  ScanLine,
} from "lucide-react";
import Link from "next/link";
import { buildQueryPath, createIdempotencyKey } from "@arclivo/api-client";
import {
  copyBlock,
  circulationLabel,
  issueBlock,
  deskConditions,
  formatDeskFine,
  normalizeLibraryScan,
  type DeskBorrower,
  type DeskCopyLookup,
  type DeskMode,
  type DeskCondition,
} from "@arclivo/portal-core";
import { DataTable } from "@arclivo/ui";
import { libraryFetch } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibrarySkeleton,
  useLibraryT,
} from "../LibrarianPrimitives";
import { formatLibraryDate } from "../librarian-portal-config";
import { LibraryCamera } from "../LibraryCamera";

const api = "/api/v1/school/library";
const modes = { issue: "Issue", return: "Return", renew: "Renew" };
const confirmText = { issue: "Confirm issue", return: "Confirm return", renew: "Confirm renewal" };
const successes = { issue: "Book issued", return: "Book returned", renew: "Loan renewed" };
type Row = {
  id: string;
  membershipNo: string;
  status: string;
  student?: { preferredDisplayName: string } | null;
  employee?: { displayName: string } | null;
};
type Result = {
  loan: { dueAt: string; status: string };
  fineQuote?: { amountMinor: string };
  currencyCode?: string;
  reservationOffered?: boolean;
  replayed?: boolean;
};
type Loan = {
  id: string;
  status: string;
  dueAt: string;
  issuedAt: string;
  returnedAt?: string | null;
  member: { membershipNo: string; memberType: string };
  copy: { accessionNumber: string; barcode: string; edition: { title: { title: string } } };
};

function listenHash(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}
function listenNetwork(change: () => void) {
  window.addEventListener("online", change);
  window.addEventListener("offline", change);
  return () => {
    window.removeEventListener("online", change);
    window.removeEventListener("offline", change);
  };
}
function LoanHistory({ scope, timezone }: { scope: string; timezone: string }) {
  const { t, locale } = useLibraryT();
  const query = useInfiniteQuery({
    queryKey: ["library-history", scope],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) =>
      libraryFetch<{ loans: Loan[] }>(
        buildQueryPath(api + "/loans", { cursor: pageParam, limit: 50 }),
        { signal },
      ),
    getNextPageParam: ({ loans }) => (loans.length === 50 ? loans.at(-1)?.id : undefined),
    gcTime: 0,
    retry: false,
  });
  const rows = query.data?.pages.flatMap((p) => p.loans) ?? [];
  const localDate = (value: string) =>
    new Date(value).toLocaleDateString(locale, { timeZone: timezone });
  if (query.isPending) return <LibrarySkeleton />;
  if (query.isError)
    return <LibraryErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  return (
    <section className="lc-panel lc-history">
      <h2>{t("Circulation history")}</h2>
      <DataTable
        data={rows}
        columns={[
          { id: "book", header: t("Book"), accessorFn: (r: Loan) => r.copy.edition.title.title },
          { id: "copy", header: t("Book copy"), accessorFn: (r: Loan) => r.copy.accessionNumber },
          { id: "member", header: t("Member"), accessorFn: (r: Loan) => r.member.membershipNo },
          { id: "issued", header: t("Issued"), accessorFn: (r: Loan) => localDate(r.issuedAt) },
          {
            id: "due",
            header: t("Due date"),
            accessorFn: (r: Loan) => formatLibraryDate(r.dueAt, locale),
          },
          {
            id: "returned",
            header: t("Returned"),
            accessorFn: (r: Loan) => (r.returnedAt ? localDate(r.returnedAt) : "—"),
          },
          {
            id: "status",
            header: t("Status"),
            accessorFn: (r: Loan) => circulationLabel(r.status, t),
          },
        ]}
        emptyTitle={t("No circulation yet")}
        emptyDescription={t("No matching library records")}
        csvExport={{
          filename: "library-loans.csv",
          columns: [
            { id: "book", header: t("Book"), value: (r: Loan) => r.copy.edition.title.title },
            { id: "member", header: t("Member"), value: (r: Loan) => r.member.membershipNo },
            { id: "copy", header: t("Book copy"), value: (r: Loan) => r.copy.accessionNumber },
            { id: "due", header: t("Due date"), value: (r: Loan) => r.dueAt },
            { id: "memberType", header: t("Member type"), value: (r: Loan) => r.member.memberType },
            { id: "barcode", header: t("Barcode"), value: (r: Loan) => r.copy.barcode },
            { id: "issued", header: t("Issued"), value: (r: Loan) => r.issuedAt },
            { id: "returned", header: t("Returned"), value: (r: Loan) => r.returnedAt ?? "" },
            { id: "status", header: t("Status"), value: (r: Loan) => r.status },
          ],
        }}
      />
      {query.hasNextPage && (
        <button
          type="button"
          className="lc-secondary"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {t("Load more")}
        </button>
      )}
    </section>
  );
}

function MemberSelector({
  libraryId,
  scope,
  busy,
  onSelect,
  onScan,
}: {
  libraryId: string;
  scope: string;
  busy: boolean;
  onSelect: (id: string) => void;
  onScan: (code: string) => void;
}) {
  const { t } = useLibraryT();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(input.trim()), 220);
    return () => clearTimeout(timer);
  }, [input]);
  const query = useInfiniteQuery({
    queryKey: ["desk-members", scope, libraryId, search],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      libraryFetch<{ members: Row[] }>(
        buildQueryPath(api + "/members", {
          libraryId,
          search: search || undefined,
          limit: 12,
          cursor: pageParam,
        }),
        { signal },
      ),
    getNextPageParam: ({ members }) => (members.length === 12 ? members.at(-1)?.id : undefined),
    gcTime: 0,
    retry: false,
  });
  const rows = query.data?.pages.flatMap((page) => page.members) ?? [];
  return (
    <div className="lc-stack">
      <h2>{t("Choose member")}</h2>
      <label className="lc-input">
        <Search size={18} />
        <input
          type="search"
          aria-label={t("Search members")}
          placeholder={t("Name, membership or admission number")}
          value={input}
          maxLength={100}
          disabled={busy}
          onChange={(e) => setInput(e.target.value)}
        />
      </label>
      <LibraryCamera key={String(busy)} kind="card" disabled={busy} onCode={onScan} />
      {query.isPending || input.trim() !== search ? (
        <LibrarySkeleton rows={2} />
      ) : query.isError ? (
        <LibraryErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {rows.length === 0 && <LibraryEmptyState title={t("No members found")} />}
          <div className="lc-results">
            {rows.map((row) => (
              <button type="button" key={row.id} disabled={busy} onClick={() => onSelect(row.id)}>
                <UserRound size={17} />
                <span>
                  {row.student?.preferredDisplayName ||
                    row.employee?.displayName ||
                    row.membershipNo}
                  <small>
                    {row.membershipNo} · {circulationLabel(row.status, t)}
                  </small>
                </span>
              </button>
            ))}
          </div>
          {query.hasNextPage && (
            <button
              className="lc-secondary"
              disabled={busy || query.isFetchingNextPage}
              type="button"
              onClick={() => void query.fetchNextPage()}
            >
              {t("Load more")}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function Summary({
  book,
  title,
  subtitle,
  change,
}: {
  book?: boolean;
  title: string;
  subtitle: string;
  change?: () => void;
}) {
  const { t } = useLibraryT();
  return (
    <div className="lc-summary">
      <span>{t(book ? "Book copy" : "Member")}</span>
      <div>
        <span className={book ? "lc-book" : "lc-person"}>
          {book ? <BookMarked size={20} /> : <UserRound size={20} />}
        </span>
        <div>
          <strong>{title}</strong>
          <small>{subtitle}</small>
        </div>
        {change && (
          <button
            type="button"
            onClick={change}
            aria-label={t(book ? "Change copy" : "Change member")}
          >
            {t("Change")}
          </button>
        )}
      </div>
    </div>
  );
}

function Flow({
  mode,
  scope,
  onBusy,
}: {
  mode: DeskMode;
  scope: string;
  onBusy: (value: boolean) => void;
}) {
  const { t, locale } = useLibraryT();
  const online = useSyncExternalStore(
    listenNetwork,
    () => navigator.onLine,
    () => true,
  );
  const [code, setCode] = useState("");
  const [result, setResult] = useState<DeskCopyLookup | null>(null);
  const [borrower, setBorrower] = useState<DeskBorrower | null>(null);
  const [condition, setCondition] = useState<DeskCondition | "">("");
  const [receipt, setReceipt] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const issueKey = useRef("");
  const copy = result?.copy;
  const loan = result?.activeLoan;
  const member = borrower?.member;
  const blocked = result
    ? copyBlock(mode, result) ||
      (mode === "issue" && borrower ? issueBlock(result.copy, borrower) : null)
    : null;
  const ready =
    !!copy &&
    !blocked &&
    (mode === "issue" ? !!member : !!loan && (mode !== "return" || !!condition));
  function reset() {
    if (lock.current) return;
    setCode("");
    setReceipt(null);
    setResult(null);
    setCondition("");
    setBorrower(null);
    setError("");
    issueKey.current = "";
  }
  async function run(job: () => Promise<void>) {
    if (lock.current || !online) return;
    lock.current = true;
    setBusy(true);
    onBusy(true);
    setError("");
    try {
      await job();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to complete the request"));
    } finally {
      lock.current = false;
      setBusy(false);
      onBusy(false);
    }
  }
  function lookup(raw: string) {
    const id = normalizeLibraryScan(raw, "copy");
    if (!id) {
      setError(t("Enter a physical copy barcode or accession number."));
      return;
    }
    setCode(id);
    void run(async () => {
      const found = await libraryFetch<DeskCopyLookup>(
        buildQueryPath(api + "/copies/lookup", { code: id }),
      );
      setResult(found);
    });
  }
  function choose(id: string, card?: string) {
    if (!copy) return;
    void run(async () => {
      const memberId = card
        ? (
            await libraryFetch<{ memberId: string }>(api + "/members/scan", {
              method: "POST",
              body: { libraryId: copy.libraryId, code: card },
            })
          ).memberId
        : id;
      const person = await libraryFetch<DeskBorrower>(
        api + "/members/" + encodeURIComponent(memberId),
      );
      issueKey.current = createIdempotencyKey("library-issue");
      setBorrower(person);
    });
  }
  function confirm() {
    if (!ready || !copy || receipt) return;
    void run(async () => {
      const path = mode === "issue" ? "/issue" : "/" + encodeURIComponent(loan!.id) + "/" + mode;
      const body =
        mode === "issue"
          ? { copyId: copy.id, memberId: member!.id, idempotencyKey: issueKey.current }
          : mode === "return"
            ? { condition }
            : { expectedDueAt: loan!.dueAt };
      const saved = await libraryFetch<Result>(api + "/loans" + path, { method: "POST", body });
      if (!saved?.loan) throw new Error(t("Check the loan before retrying."));
      setReceipt(saved);
    });
  }
  const date = (d: string) =>
    new Date(d).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const row = (label: string, value: ReactNode) => (
    <div className="lc-pair">
      <span>{t(label)}</span>
      <b>{value}</b>
    </div>
  );
  const steps = mode === "issue" ? ["Book", "Member", "Review"] : ["Book", "Review"];
  const at = receipt
    ? steps.length
    : !copy
      ? 0
      : mode === "issue" && !member
        ? 1
        : steps.length - 1;
  const fine = loan?.fineQuote;
  return (
    <div className="lc-panel" aria-busy={busy}>
      {!receipt && (
        <ol className="lc-steps">
          {steps.map((step, i) => (
            <li
              key={step}
              aria-current={at === i ? "step" : undefined}
              className={i <= at ? "lc-on" : ""}
            >
              <b>{i < at ? <Check size={15} /> : i + 1}</b>
              {t(step)}
            </li>
          ))}
        </ol>
      )}
      {!online && (
        <p className="lc-warning" role="alert">
          {t("Offline. Reconnect to continue.")}
        </p>
      )}
      {error && (
        <p className="lc-warning" role="alert">
          {error}
        </p>
      )}
      {receipt ? (
        <div className="lc-stack" role="status">
          <CircleCheck className="lc-success" size={42} />
          <h2>
            {t(
              receipt.replayed && receipt.loan.status !== "ACTIVE"
                ? "This issue was already recorded"
                : successes[mode],
            )}
          </h2>
          <p>
            {copy?.title} · {copy?.accessionNumber}
          </p>
          <p>{member?.displayName ?? loan?.memberName}</p>
          {mode !== "return" && row("Due date", date(receipt.loan.dueAt))}
          {receipt.fineQuote &&
            receipt.currencyCode &&
            row(
              "Fine quote",
              formatDeskFine(receipt.fineQuote.amountMinor, receipt.currencyCode, locale),
            )}
          {mode === "return" && (
            <p>
              {t(
                receipt.reservationOffered
                  ? "Reserved for the next member"
                  : condition === "DAMAGED"
                    ? "Removed from circulation"
                    : "Available for issue",
              )}
            </p>
          )}
          <button type="button" className="lc-action" onClick={reset}>
            <ScanLine size={18} />
            {t("Scan another")}
          </button>
        </div>
      ) : !copy ? (
        <form
          className="lc-stack"
          onSubmit={(e) => {
            e.preventDefault();
            lookup(code);
          }}
        >
          <LibraryCamera key={String(busy || !online)} disabled={busy || !online} onCode={lookup} />
          <div className="lc-or">{t("or enter manually")}</div>
          <label htmlFor="library-barcode">{t("Barcode or accession number")}</label>
          <div className="lc-input">
            <Keyboard size={19} />
            <input
              id="library-barcode"
              autoComplete="off"
              placeholder="ACC-1187"
              maxLength={104}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setError("");
              }}
              disabled={busy}
            />
          </div>
          <button type="submit" className="lc-action" disabled={!online || busy || !code.trim()}>
            <Search size={18} />
            {t(busy ? "Checking…" : "Find copy")}
          </button>
        </form>
      ) : (
        <fieldset disabled={busy} className="lc-stack">
          <Summary
            book
            title={copy.title}
            subtitle={
              copy.libraryName +
              " · " +
              copy.accessionNumber +
              " · " +
              circulationLabel(copy.status, t)
            }
            change={reset}
          />
          {mode !== "issue" && loan && (
            <Summary title={loan.memberName} subtitle={loan.membershipNo} />
          )}
          {mode === "issue" && member && (
            <Summary
              title={member.displayName}
              subtitle={member.membershipNo}
              change={() => {
                setBorrower(null);
                setError("");
              }}
            />
          )}
          {blocked ? (
            <p role="alert" className="lc-warning">
              {t(blocked)}
            </p>
          ) : (
            <>
              {mode === "issue" && !borrower && (
                <MemberSelector
                  scope={scope}
                  libraryId={copy.libraryId}
                  busy={busy || !online}
                  onSelect={(id) => choose(id)}
                  onScan={(v) => choose("", v)}
                />
              )}
              {mode === "issue" && borrower && (
                <>
                  {row("Issue date", date(borrower.schoolDate))}
                  {row("Due date", date(borrower.issueDueAt!))}
                  <div className="lc-note">
                    <Check size={18} />
                    {t("Remaining capacity")} · {borrower.eligibility.remainingCapacity}
                  </div>
                </>
              )}
              {loan && row("Due date", date(loan.dueAt))}
              {mode === "return" && (
                <>
                  <label htmlFor="lc-condition">{t("Copy condition")}</label>
                  <select
                    id="lc-condition"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as DeskCondition)}
                  >
                    <option value="">{t("Select condition")}</option>
                    {deskConditions.map((c) => (
                      <option key={c} value={c}>
                        {circulationLabel(c, t)}
                      </option>
                    ))}
                  </select>
                  {fine &&
                    row("Fine quote", formatDeskFine(fine.amountMinor, fine.currencyCode, locale))}
                  <p className="lc-note">
                    {t(
                      condition === "DAMAGED"
                        ? "Damaged copies stay unavailable."
                        : "No payment is collected on return.",
                    )}
                  </p>
                </>
              )}
              {mode === "renew" && loan && (
                <>
                  {row("New due date", date(loan.renewalDueAt!))}
                  {row("Previous renewals", loan.renewalCount)}
                </>
              )}
              {(member || loan) && (
                <button
                  type="button"
                  className="lc-action"
                  disabled={busy || !ready || !online}
                  onClick={confirm}
                >
                  <Check size={18} />
                  {t(busy ? "Saving…" : confirmText[mode])}
                </button>
              )}
            </>
          )}
          {blocked && (
            <button type="button" className="lc-secondary" onClick={reset}>
              {t("Scan another")}
            </button>
          )}
        </fieldset>
      )}
    </div>
  );
}

export function CirculationDesk({
  permissions,
  scope = "preview",
  timezone = "UTC",
}: {
  permissions: readonly string[];
  scope?: string;
  timezone?: string;
}) {
  const { t } = useLibraryT();
  const hash = useSyncExternalStore(
    listenHash,
    () => window.location.hash.slice(1),
    () => "",
  );
  const [busy, setBusy] = useState(false);
  const available = (Object.keys(modes) as DeskMode[]).filter((k) =>
    permissions.includes(k === "return" ? "library.return" : "library.issue"),
  );
  const mode = available.find((k) => k === hash) ?? available[0];
  const history = hash === "history" || !mode;
  if (!permissions.includes("library.view"))
    return <LibraryEmptyState title={t("Library access unavailable")} />;
  return (
    <div className="lc-desk">
      <header>
        <Link aria-label={t("Library Desk")} href="/portal/library">
          <ArrowLeft size={20} />
        </Link>
        <h1>{t("Issue & Return")}</h1>
        <a
          href="#history"
          aria-label={t("Circulation history")}
          aria-current={history ? "page" : undefined}
          onClick={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          <History size={20} />
        </a>
      </header>
      {available.length > 0 && (
        <nav aria-label={t("Circulation")}>
          {available.map((k) => (
            <a
              key={k}
              href={"#" + k}
              aria-current={!history && mode === k ? "page" : undefined}
              onClick={(e) => {
                if (busy) e.preventDefault();
              }}
            >
              {t(modes[k])}
            </a>
          ))}
        </nav>
      )}
      {history ? (
        <LoanHistory scope={scope} timezone={timezone} />
      ) : (
        <Flow key={mode} mode={mode} scope={scope} onBusy={setBusy} />
      )}
    </div>
  );
}
