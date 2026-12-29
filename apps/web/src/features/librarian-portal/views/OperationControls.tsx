"use client";
import { useState, useRef, type ReactNode } from "react";
import { useQuery, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import {
  editionOptions,
  memberDisplay,
  type ShelfBook,
  type ShelfMember,
} from "@arclivo/portal-core";
import { libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import { LibraryErrorState, LibrarySkeleton, useLibraryT } from "../LibrarianPrimitives";
import { base, useSearchDelay } from "./CollectionForms";
export type DeskAccess = {
  scope: string;
  library: LibraryRecord;
  canExport: boolean;
  manage: boolean;
  issue: boolean;
  returns: boolean;
};
export function useRecords<T>(ctx: DeskAccess, path: string, filters: Record<string, string> = {}) {
  const url = buildQueryPath(base + path, { libraryId: ctx.library.id, ...filters });
  return useQuery({
    queryKey: ["library-operations", ctx.scope, url],
    queryFn: ({ signal }) => libraryFetch<T>(url, { signal }),
  });
}
export function useRows<T extends { id: string }>(
  ctx: DeskAccess,
  key: string,
  filters: Record<string, string> = {},
) {
  const query = useInfiniteQuery({
    queryKey: ["library-operations", ctx.scope, ctx.library.id, key, filters],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) =>
      (
        await libraryFetch<Record<string, T[]>>(
          buildQueryPath(base + "/" + key, {
            libraryId: key === "books" ? undefined : ctx.library.id,
            limit: 25,
            cursor: pageParam,
            ...filters,
          }),
          { signal },
        )
      )[key],
    getNextPageParam: (page) => (page.length === 25 ? page.at(-1)?.id : undefined),
  });
  return { ...query, rows: query.data?.pages.flat() ?? [] };
}
type Result = {
  isPending: boolean;
  error: Error | null;
  refetch: () => Promise<unknown>;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  fetchNextPage?: () => Promise<unknown>;
};
export function Results({
  query,
  children,
  empty = false,
}: {
  query: Result;
  children: ReactNode;
  empty?: boolean;
}) {
  const { t } = useLibraryT();
  if (query.error)
    return <LibraryErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <LibrarySkeleton rows={3} />;
  return (
    <>
      {empty ? <p>{t("No records found")}</p> : children}
      {query.hasNextPage && (
        <button
          type="button"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage?.()}
        >
          {t("Load more")}
        </button>
      )}
    </>
  );
}
export function useAction() {
  const client = useQueryClient(),
    { t } = useLibraryT();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [note, setNote] = useState("");
  async function run(work: () => Promise<string | void>, refresh = true) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNote("");
    try {
      if (!navigator.onLine) throw new Error("Offline. Reconnect to continue.");
      const message = await work();
      if (message) setNote(message);
      if (refresh)
        await client.invalidateQueries({
          predicate: ({ queryKey: [key] }) =>
            typeof key === "string" && (key.startsWith("library") || key.startsWith("desk-")),
        });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to complete the request");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    run,
    busy,
    feedback: (
      <>
        {error && (
          <p role="alert" className="lc-warning">
            {t(error)}
          </p>
        )}
        {note && (
          <p role="status" className="lc-note">
            {t(note)}
          </p>
        )}
      </>
    ),
  };
}
export function Finder({ ctx, member = false }: { ctx: DeskAccess; member?: boolean }) {
  const { t } = useLibraryT(),
    [input, set] = useState(""),
    search = useSearchDelay(input);
  const query = useRows<ShelfMember | ShelfBook>(
    ctx,
    member ? "members" : "books",
    search ? { search } : {},
  );
  const options = query.rows.flatMap((row) =>
    "editions" in row
      ? editionOptions([row])
      : row.status === "ACTIVE"
        ? [{ value: row.id, label: memberDisplay(row) + " · " + row.membershipNo }]
        : [],
  );
  return (
    <div className="op-stack">
      <label>
        {t(member ? "Search members" : "Search books")}
        <input
          type="search"
          maxLength={100}
          placeholder={t(member ? "Name or member ID" : "Title, author or ISBN")}
          value={input}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <Results query={query}>
        <label>
          {t(member ? "Member" : "Edition")}
          <select key={input} required defaultValue="" name={member ? "memberId" : "editionId"}>
            <option value="">
              {t(
                input.trim() !== search
                  ? "Loading"
                  : options.length
                    ? member
                      ? "Select member"
                      : "Choose an edition"
                    : "No records found",
              )}
            </option>
            {input.trim() === search &&
              options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
          </select>
        </label>
      </Results>
    </div>
  );
}
export function Numbers({ items }: { items: Record<string, string | number> }) {
  const { t } = useLibraryT();
  return (
    <div className="bk-numbers">
      {Object.entries(items).map(([key, value]) => (
        <div key={key}>
          <b>{value}</b>
          <small>{t(key)}</small>
        </div>
      ))}
    </div>
  );
}
export function Row({
  title,
  details,
  children,
}: {
  title: string;
  details: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="bk-line op-row">
      <div className="bk-name">
        <b>{title}</b>
        <small>{details}</small>
      </div>
      {children}
    </div>
  );
}
export const field = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
