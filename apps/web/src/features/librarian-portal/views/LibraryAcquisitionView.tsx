"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PackagePlus, RotateCcw } from "lucide-react";
import { formatMinorCurrency, formatShortDate, libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryPageHeader,
  LibrarySection,
  LibrarySkeleton,
  LibraryStatusIndicator,
  useLibraryT,
} from "../LibrarianPrimitives";

type BookOption = {
  id: string;
  title: string;
  editions: Array<{ id: string; editionLabel: string | null }>;
};

type AcquisitionRecord = {
  id: string;
  createdAt: string;
  referenceNo: string;
  method: string;
  supplierOrDonor: string;
  receivedDate: string;
  totalCopies: number;
  totalCostMinor: string;
  currencyCode: string;
  notes: string;
};

export function LibraryAcquisitionView() {
  const { t, locale } = useLibraryT();
  const [libraries, setLibraries] = useState<LibraryRecord[]>([]);
  const [books, setBooks] = useState<BookOption[]>([]);
  const [history, setHistory] = useState<AcquisitionRecord[]>([]);
  const [libraryId, setLibraryId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (selectedLib?: string) => {
    setLoading(true);
    setError(null);
    try {
      const libs = await libraryFetch<{ libraries: LibraryRecord[] }>("/api/v1/school/library/libraries");
      const bookRes = await libraryFetch<{ books: BookOption[] }>("/api/v1/school/library/books?limit=100");
      setLibraries(libs.libraries);
      setBooks(bookRes.books);
      const activeLib = selectedLib ?? libs.libraries[0]?.id ?? "";
      setLibraryId(activeLib);
      const q = activeLib ? `?libraryId=${encodeURIComponent(activeLib)}` : "";
      const hist = await libraryFetch<{ acquisitions: AcquisitionRecord[] }>(`/api/v1/school/library/acquisitions${q}`);
      setHistory(hist.acquisitions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load acquisition workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  async function handleReceive(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const editionId = String(fd.get("editionId") ?? "");
    const quantity = Number(fd.get("quantity") ?? 1);
    const rawUnitRupees = String(fd.get("unitCost") ?? "").trim();
    const unitCostMinor = rawUnitRupees ? String(Math.round(Number(rawUnitRupees) * 100)) : null;

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await libraryFetch<{ totalCopies: number; referenceNo: string }>("/api/v1/school/library/acquisitions", {
        method: "POST",
        body: {
          libraryId,
          method: String(fd.get("method") ?? "PURCHASE"),
          referenceNo: String(fd.get("referenceNo") ?? "").trim(),
          supplierOrDonor: String(fd.get("supplierOrDonor") ?? "").trim() || undefined,
          receivedDate: String(fd.get("receivedDate") ?? ""),
          notes: String(fd.get("notes") ?? "").trim() || undefined,
          items: [
            {
              editionId,
              quantity,
              unitCostMinor,
              accessionPrefix: String(fd.get("accessionPrefix") ?? "LIB").trim() || "LIB",
              rack: String(fd.get("rack") ?? "").trim() || undefined,
              shelf: String(fd.get("shelf") ?? "").trim() || undefined,
              condition: String(fd.get("condition") ?? "NEW"),
            },
          ],
        },
      });
      form.reset();
      setNotice(`Received ${res.totalCopies} physical copies under reference ${res.referenceNo}. Unique accession numbers & barcodes assigned.`);
      await load(libraryId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record acquisition batch.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <LibraryPageHeader
        eyebrow={t("Library Operations")}
        title={t("Book Acquisition")}
        subtitle="Receive purchased, donated, transferred, or replacement copies directly into the physical inventory with automatic accession & barcode assignment."
        action={
          <button
            type="button"
            onClick={() => void load(libraryId || undefined)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Refresh
          </button>
        }
      />

      {error ? <LibraryErrorState message={error} onRetry={() => void load(libraryId || undefined)} /> : null}
      {notice ? (
        <div role="status" className="rounded-md border border-[var(--success)]/30 bg-[var(--accent)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-foreground)]">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5">
          <LibrarySection title="Receive batch into inventory">
            <form onSubmit={(e) => void handleReceive(e)} className="space-y-3 text-xs">
              <label className="grid gap-1 font-medium">
                Library
                <select value={libraryId} onChange={(e) => setLibraryId(e.target.value)} required className="h-9 rounded-md border border-input bg-background px-3 font-normal">
                  {libraries.map((lib) => (
                    <option key={lib.id} value={lib.id}>{lib.name} ({lib.code})</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 font-medium">
                  Method
                  <select name="method" defaultValue="PURCHASE" className="h-9 rounded-md border border-input bg-background px-3 font-normal">
                    <option value="PURCHASE">Purchase</option>
                    <option value="DONATION">Donation</option>
                    <option value="TRANSFER">Transfer</option>
                    <option value="REPLACEMENT">Replacement</option>
                    <option value="OTHER">Other</option>
                  </select>
                </label>
                <label className="grid gap-1 font-medium">
                  Received date
                  <input name="receivedDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
              </div>
              <label className="grid gap-1 font-medium">
                Reference / Challan No.
                <input name="referenceNo" required placeholder="e.g. PO-2026-041" className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1 font-medium">
                Supplier / Donor (optional)
                <input name="supplierOrDonor" placeholder="Vendor or donor name" className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1 font-medium">
                Catalog edition
                <select name="editionId" required defaultValue="" className="h-9 rounded-md border border-input bg-background px-3 font-normal">
                  <option value="" disabled>Select existing edition</option>
                  {books.flatMap((b) =>
                    b.editions.map((ed) => (
                      <option key={ed.id} value={ed.id}>
                        {b.title}{ed.editionLabel ? ` · ${ed.editionLabel}` : ""}
                      </option>
                    )),
                  )}
                </select>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="grid gap-1 font-medium">
                  Qty
                  <input name="quantity" type="number" min={1} max={100} defaultValue={1} required className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
                <label className="grid gap-1 font-medium">
                  Unit cost
                  <input name="unitCost" type="number" min={0} step="0.01" placeholder="0.00" className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
                <label className="grid gap-1 font-medium">
                  Prefix
                  <input name="accessionPrefix" defaultValue="LIB" className="h-9 rounded-md border border-input bg-background px-3 font-mono font-normal uppercase" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 font-medium">
                  Rack
                  <input name="rack" placeholder="Rack A" className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
                <label className="grid gap-1 font-medium">
                  Shelf
                  <input name="shelf" placeholder="Shelf 02" className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
              </div>
              <button
                type="submit"
                disabled={busy || !libraryId}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                <PackagePlus className="size-3.5" aria-hidden="true" />
                {busy ? "Receiving…" : "Receive & register copies"}
              </button>
            </form>
          </LibrarySection>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <LibrarySection title="Acquisition history" meta="Immutable receiving audit trail">
            {loading ? (
              <LibrarySkeleton rows={5} />
            ) : history.length === 0 ? (
              <LibraryEmptyState title="No acquisitions recorded yet" description="Completed purchase, donation, or transfer batches appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead className="border-b border-border text-[11px] font-medium text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Reference</th>
                      <th className="py-2 pr-3">Method</th>
                      <th className="py-2 pr-3">Supplier / Donor</th>
                      <th className="py-2 pr-3 text-right">Copies</th>
                      <th className="py-2 pr-3 text-right">Total Cost</th>
                      <th className="py-2 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 pr-3 font-mono text-[11px] font-medium text-foreground">{row.referenceNo}</td>
                        <td className="py-2.5 pr-3">
                          <LibraryStatusIndicator label={row.method} tone={row.method === "DONATION" ? "success" : "accent"} />
                        </td>
                        <td className="py-2.5 pr-3 text-muted-foreground">{row.supplierOrDonor || "—"}</td>
                        <td className="tabular-nums py-2.5 pr-3 text-right font-semibold text-foreground">{row.totalCopies}</td>
                        <td className="tabular-nums py-2.5 pr-3 text-right text-foreground">
                          {formatMinorCurrency(row.totalCostMinor, row.currencyCode, locale)}
                        </td>
                        <td className="tabular-nums py-2.5 text-right text-muted-foreground">
                          {formatShortDate(row.receivedDate || row.createdAt, locale)}
                        </td>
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
