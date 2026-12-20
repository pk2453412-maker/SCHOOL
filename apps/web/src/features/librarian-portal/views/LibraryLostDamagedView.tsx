"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryPageHeader,
  LibrarySection,
  LibrarySkeleton,
  LibraryStatusIndicator,
  useLibraryT,
} from "../LibrarianPrimitives";

type CopyRow = {
  id: string;
  accessionNumber: string;
  barcode: string;
  status: "DAMAGED" | "UNDER_REPAIR" | "LOST" | "WITHDRAWN";
  condition: string;
  rack: string | null;
  shelf: string | null;
  edition: { title: { title: string } };
};

const ISSUE_STATUSES = ["DAMAGED", "UNDER_REPAIR", "LOST", "WITHDRAWN"] as const;

export function LibraryLostDamagedView() {
  const { t } = useLibraryT();
  const [libraries, setLibraries] = useState<LibraryRecord[]>([]);
  const [libraryId, setLibraryId] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof ISSUE_STATUSES)[number]>("DAMAGED");
  const [copies, setCopies] = useState<CopyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (libId: string, st: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await libraryFetch<{ copies: CopyRow[] }>(
        `/api/v1/school/library/copies?libraryId=${encodeURIComponent(libId)}&status=${encodeURIComponent(st)}&limit=100`,
      );
      setCopies(res.copies);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load copies.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const libs = await libraryFetch<{ libraries: LibraryRecord[] }>("/api/v1/school/library/libraries");
        setLibraries(libs.libraries);
        const firstId = libs.libraries[0]?.id ?? "";
        setLibraryId(firstId);
        if (firstId) await load(firstId, statusFilter);
        else setLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load libraries.");
        setLoading(false);
      }
    })();
  }, [load, statusFilter]);

  async function transition(copy: CopyRow, nextStatus: string, nextCondition?: string) {
    setBusyId(copy.id);
    setError(null);
    setNotice(null);
    try {
      await libraryFetch(`/api/v1/school/library/copies/${copy.id}`, {
        method: "PATCH",
        body: {
          status: nextStatus,
          ...(nextCondition ? { condition: nextCondition } : {}),
          reason: `Transitioned from ${copy.status} to ${nextStatus}`,
        },
      });
      setNotice(`${copy.accessionNumber} moved to ${nextStatus}. History preserved.`);
      await load(libraryId, statusFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update copy status.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <LibraryPageHeader
        eyebrow={t("Library Operations")}
        title={t("Lost & Damaged")}
        subtitle="Manage damaged, under-repair, lost, and withdrawn physical copies with full audit history."
        action={
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Library"
              value={libraryId}
              onChange={(e) => {
                setLibraryId(e.target.value);
                if (e.target.value) void load(e.target.value, statusFilter);
              }}
              className="h-9 rounded-md border border-input bg-card px-3 text-xs"
            >
              {libraries.map((lib) => (
                <option key={lib.id} value={lib.id}>{lib.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => libraryId && void load(libraryId, statusFilter)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        }
      />

      {error ? <LibraryErrorState message={error} /> : null}
      {notice ? (
        <div role="status" className="rounded-md border border-[var(--success)]/30 bg-[var(--accent)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-foreground)]">
          {notice}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {ISSUE_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-8 rounded-md border px-3 text-xs font-medium ${
              statusFilter === st
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-muted"
            }`}
          >
            {st.replace("_", " ")}
          </button>
        ))}
      </div>

      <LibrarySection title={`${statusFilter.replace("_", " ")} copies`} meta={`${copies.length} items`}>
        {loading ? (
          <LibrarySkeleton rows={5} />
        ) : copies.length === 0 ? (
          <LibraryEmptyState
            title={`No ${statusFilter.toLowerCase().replace("_", " ")} copies`}
            description="Historical copy identifiers are never deleted or silently reused."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-border text-[11px] font-medium text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Accession / Barcode</th>
                  <th className="py-2 pr-3">Condition</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Authorized actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {copies.map((copy) => (
                  <tr key={copy.id}>
                    <td className="py-2.5 pr-3 font-medium text-foreground">{copy.edition.title.title}</td>
                    <td className="tabular-nums py-2.5 pr-3 font-mono text-[11px] text-muted-foreground">{copy.accessionNumber} · {copy.barcode}</td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{copy.condition}</td>
                    <td className="py-2.5 pr-3">
                      <LibraryStatusIndicator
                        label={copy.status.replace("_", " ")}
                        tone={copy.status === "LOST" ? "error" : copy.status === "WITHDRAWN" ? "muted" : "warning"}
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        {copy.status === "DAMAGED" ? (
                          <button type="button" disabled={busyId === copy.id} onClick={() => void transition(copy, "UNDER_REPAIR")} className="h-7 rounded border border-border bg-background px-2 text-[11px] hover:bg-muted">
                            Send to repair
                          </button>
                        ) : null}
                        {copy.status !== "WITHDRAWN" && copy.status !== "AVAILABLE" ? (
                          <button type="button" disabled={busyId === copy.id} onClick={() => void transition(copy, "AVAILABLE", "FAIR")} className="h-7 rounded border border-border bg-background px-2 text-[11px] text-[var(--success)] hover:bg-muted">
                            Restore available
                          </button>
                        ) : null}
                        {copy.status !== "WITHDRAWN" ? (
                          <button type="button" disabled={busyId === copy.id} onClick={() => void transition(copy, "WITHDRAWN")} className="h-7 rounded border border-border bg-background px-2 text-[11px] text-[var(--destructive)] hover:bg-muted">
                            Withdraw
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </LibrarySection>
    </div>
  );
}
