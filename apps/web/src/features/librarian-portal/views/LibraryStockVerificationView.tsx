"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ClipboardCheck, Download } from "lucide-react";
import { neutralizeCsvCell } from "@arclivo/library/catalog";
import { formatShortDate, libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryMetric,
  LibraryPageHeader,
  LibrarySection,
  LibrarySkeleton,
  LibraryStatusIndicator,
  useLibraryT,
} from "../LibrarianPrimitives";

type VerificationResult = {
  sessionTitle: string;
  libraryName: string;
  summary: {
    expectedCount: number;
    verifiedCount: number;
    onLoanCount: number;
    pendingCount: number;
    mismatchCount: number;
    unknownCount: number;
    duplicateScanCount: number;
    damagedCount: number;
  };
  missingPending: Array<{ accessionNumber: string; barcode: string; title: string; status: string; rack: string | null; shelf: string | null }>;
  locationMismatches: Array<{ accessionNumber: string; barcode: string; title: string; actualRack: string | null; actualShelf: string | null }>;
  unknownCodes: string[];
};

type SessionRow = {
  id: string;
  createdAt: string;
  sessionTitle: string;
  rackScope: string;
  shelfScope: string;
  expectedCount: number;
  verifiedCount: number;
  pendingCount: number;
  mismatchCount: number;
  unknownCount: number;
};

export function LibraryStockVerificationView() {
  const { t, locale } = useLibraryT();
  const [libraries, setLibraries] = useState<LibraryRecord[]>([]);
  const [libraryId, setLibraryId] = useState("");
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [scanText, setScanText] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async (libId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const libs = await libraryFetch<{ libraries: LibraryRecord[] }>("/api/v1/school/library/libraries");
      setLibraries(libs.libraries);
      const activeLib = libId ?? libs.libraries[0]?.id ?? "";
      setLibraryId(activeLib);
      const q = activeLib ? `?libraryId=${encodeURIComponent(activeLib)}` : "";
      const res = await libraryFetch<{ sessions: SessionRow[] }>(`/api/v1/school/library/stock-verification${q}`);
      setSessions(res.sessions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load stock verification history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadHistory());
  }, [loadHistory]);

  async function handleRun(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const scannedCodes = scanText
      .split(/[\r\n,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setBusy(true);
    setError(null);
    try {
      const res = await libraryFetch<VerificationResult>("/api/v1/school/library/stock-verification", {
        method: "POST",
        body: {
          libraryId,
          sessionTitle: String(fd.get("sessionTitle") ?? "").trim(),
          rackScope: String(fd.get("rackScope") ?? "").trim() || undefined,
          shelfScope: String(fd.get("shelfScope") ?? "").trim() || undefined,
          scannedCodes,
          notes: String(fd.get("notes") ?? "").trim() || undefined,
          commitAudit: true,
        },
      });
      setResult(res);
      await loadHistory(libraryId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run stock verification.");
    } finally {
      setBusy(false);
    }
  }

  function exportDiscrepancyCsv() {
    if (!result) return;
    const rows = [
      ["Type", "Identifier", "Title", "Detail"],
      ...result.missingPending.map((m) => ["PENDING_VERIFICATION", m.accessionNumber, m.title, `${m.status} (${m.rack ?? "—"} / ${m.shelf ?? "—"})`]),
      ...result.locationMismatches.map((m) => ["LOCATION_MISMATCH", m.accessionNumber, m.title, `Recorded at ${m.actualRack ?? "—"} / ${m.actualShelf ?? "—"}`]),
      ...result.unknownCodes.map((c) => ["UNKNOWN_CODE", c, "—", "Not registered in library"]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map(neutralizeCsvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stock-verification-discrepancies.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <LibraryPageHeader
        eyebrow={t("Library Operations")}
        title={t("Stock Verification")}
        subtitle="Reconcile scanned barcodes against expected rack/shelf inventory. Unscanned copies are NEVER automatically marked lost."
        action={
          result ? (
            <button
              type="button"
              onClick={exportDiscrepancyCsv}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
            >
              <Download className="size-3.5" aria-hidden="true" />
              Export discrepancy CSV
            </button>
          ) : null
        }
      />

      {error ? <LibraryErrorState message={error} onRetry={() => void loadHistory(libraryId || undefined)} /> : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5">
          <LibrarySection title="Start reconciliation session">
            <form onSubmit={(e) => void handleRun(e)} className="space-y-3 text-xs">
              <label className="grid gap-1 font-medium">
                Library
                <select value={libraryId} onChange={(e) => setLibraryId(e.target.value)} required className="h-9 rounded-md border border-input bg-background px-3 font-normal">
                  {libraries.map((lib) => (
                    <option key={lib.id} value={lib.id}>{lib.name} ({lib.code})</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 font-medium">
                Session title
                <input name="sessionTitle" required defaultValue={`Stock Check ${new Date().toISOString().slice(0, 10)}`} className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="grid min-w-0 gap-1 font-medium">
                  Rack scope (optional)
                  <input name="rackScope" placeholder="All racks" className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
                <label className="grid min-w-0 gap-1 font-medium">
                  Shelf scope (optional)
                  <input name="shelfScope" placeholder="All shelves" className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
              </div>
              <label className="grid gap-1 font-medium">
                Scanned barcodes or accession numbers (one per line or space/comma separated)
                <textarea
                  value={scanText}
                  onChange={(e) => setScanText(e.target.value)}
                  rows={7}
                  placeholder={"LIB000001\nLIB000002\nLIB-000003"}
                  className="rounded-md border border-input bg-background p-2.5 font-mono text-xs font-normal"
                />
              </label>
              <button
                type="submit"
                disabled={busy || !libraryId}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                <ClipboardCheck className="size-3.5" aria-hidden="true" />
                {busy ? "Reconciling…" : "Run verification & save snapshot"}
              </button>
            </form>
          </LibrarySection>
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-7">
          {result ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <LibraryMetric label="Expected" value={result.summary.expectedCount} />
                <LibraryMetric label="Verified" value={result.summary.verifiedCount} tone="success" />
                <LibraryMetric label="Pending / Missing" value={result.summary.pendingCount} tone={result.summary.pendingCount > 0 ? "warning" : "default"} />
                <LibraryMetric label="Unknown / Mismatch" value={result.summary.unknownCount + result.summary.mismatchCount} tone={result.summary.unknownCount + result.summary.mismatchCount > 0 ? "error" : "default"} />
              </div>

              <LibrarySection title="Discrepancy report" meta={`On loan (excluded from missing): ${result.summary.onLoanCount} · Duplicates ignored: ${result.summary.duplicateScanCount}`}>
                {result.missingPending.length === 0 && result.locationMismatches.length === 0 && result.unknownCodes.length === 0 ? (
                  <LibraryEmptyState title="No discrepancies found" description="Every expected copy in scope was verified or accounted for as on loan." />
                ) : (
                  <ul className="max-h-72 divide-y divide-border overflow-y-auto text-xs">
                    {result.missingPending.map((m) => (
                      <li key={`p-${m.accessionNumber}`} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{m.title}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">{m.accessionNumber} · {m.rack ?? "—"} / {m.shelf ?? "—"}</p>
                        </div>
                        <LibraryStatusIndicator label="Pending" tone="warning" />
                      </li>
                    ))}
                    {result.locationMismatches.map((m) => (
                      <li key={`m-${m.accessionNumber}`} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{m.title}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">{m.accessionNumber} · Recorded at {m.actualRack ?? "—"} / {m.actualShelf ?? "—"}</p>
                        </div>
                        <LibraryStatusIndicator label="Mismatch" tone="accent" />
                      </li>
                    ))}
                    {result.unknownCodes.map((c) => (
                      <li key={`u-${c}`} className="flex items-center justify-between gap-2 py-2">
                        <p className="font-mono font-medium text-[var(--destructive)]">{c}</p>
                        <LibraryStatusIndicator label="Unknown" tone="error" />
                      </li>
                    ))}
                  </ul>
                )}
              </LibrarySection>
            </>
          ) : null}

          <LibrarySection title="Previous verification snapshots">
            {loading ? (
              <LibrarySkeleton rows={4} />
            ) : sessions.length === 0 ? (
              <LibraryEmptyState title="No verification snapshots yet" description="Run a session to record an immutable audit trail." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-xs">
                  <thead className="border-b border-border text-[11px] font-medium text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Session</th>
                      <th className="py-2 pr-3">Scope</th>
                      <th className="py-2 pr-3 text-right">Verified</th>
                      <th className="py-2 pr-3 text-right">Pending</th>
                      <th className="py-2 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sessions.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 pr-3 font-medium text-foreground">{s.sessionTitle}</td>
                        <td className="py-2 pr-3 text-muted-foreground">{s.rackScope} / {s.shelfScope}</td>
                        <td className="tabular-nums py-2 pr-3 text-right text-[var(--success)]">{s.verifiedCount}/{s.expectedCount}</td>
                        <td className="tabular-nums py-2 pr-3 text-right text-[var(--warning)]">{s.pendingCount}</td>
                        <td className="tabular-nums py-2 text-right text-muted-foreground">{formatShortDate(s.createdAt, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </LibrarySection>
        </div>
      </div>
    </div>
  );
}
