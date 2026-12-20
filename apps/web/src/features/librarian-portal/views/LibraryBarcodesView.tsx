"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { BARCODE_LABEL_PRESETS, type BarcodeLabelPresetId } from "@arclivo/library/barcode";
import { Code128BarcodeSvg } from "../Code128BarcodeSvg";
import { downloadLibraryFile, libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryPageHeader,
  LibrarySection,
  LibrarySkeleton,
  useLibraryT,
} from "../LibrarianPrimitives";

type CopyRow = {
  id: string;
  accessionNumber: string;
  barcode: string;
  rack: string | null;
  shelf: string | null;
  status: string;
  edition: { title: { title: string } };
};

export function LibraryBarcodesView() {
  const { t } = useLibraryT();
  const [libraries, setLibraries] = useState<LibraryRecord[]>([]);
  const [libraryId, setLibraryId] = useState("");
  const [copies, setCopies] = useState<CopyRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [preset, setPreset] = useState<BarcodeLabelPresetId>("A4_3x8");
  const [showTitle, setShowTitle] = useState(true);
  const [showLocation, setShowLocation] = useState(true);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCopies = useCallback(async (libId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await libraryFetch<{ copies: CopyRow[] }>(
        `/api/v1/school/library/copies?libraryId=${encodeURIComponent(libId)}&limit=100`,
      );
      setCopies(res.copies);
      setSelected(new Set(res.copies.slice(0, 6).map((c) => c.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load copies.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const libData = await libraryFetch<{ libraries: LibraryRecord[] }>("/api/v1/school/library/libraries");
        setLibraries(libData.libraries);
        const firstId = libData.libraries[0]?.id ?? "";
        setLibraryId(firstId);
        if (firstId) await loadCopies(firstId);
        else setLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load libraries.");
        setLoading(false);
      }
    })();
  }, [loadCopies]);

  const filtered = copies.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.accessionNumber.toLowerCase().includes(q) ||
      c.barcode.toLowerCase().includes(q) ||
      c.edition.title.title.toLowerCase().includes(q)
    );
  });

  const previewItems = copies.filter((c) => selected.has(c.id)).slice(0, 6);

  async function handleDownloadPdf() {
    if (!libraryId || selected.size === 0) return;
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      await downloadLibraryFile("/api/v1/school/library/barcodes/pdf", `library-barcodes-${selected.size}.pdf`, {
        method: "POST",
        body: {
          libraryId,
          copyIds: Array.from(selected),
          preset,
          showTitle,
          showLocation,
        },
      });
      setNotice(`Generated Code 128B PDF for ${selected.size} physical ${selected.size === 1 ? "copy" : "copies"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate barcode PDF.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-5">
      <LibraryPageHeader
        eyebrow={t("Catalog & Inventory")}
        title={t("Barcode Labels")}
        subtitle="Generate scannable ISO Code 128B physical-copy labels as vector PDF sticker sheets without altering copy identifiers."
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={previewItems.length === 0}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              <Printer className="size-3.5" aria-hidden="true" />
              Print preview
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={generating || selected.size === 0}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              <Download className="size-3.5" aria-hidden="true" />
              {generating ? "Generating…" : `Download PDF (${selected.size})`}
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <LibrarySection title="Select physical copies" meta={`${selected.size} selected`}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <select
                aria-label="Library"
                value={libraryId}
                onChange={(e) => {
                  const id = e.target.value;
                  setLibraryId(id);
                  if (id) void loadCopies(id);
                }}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs"
              >
                {libraries.map((lib) => (
                  <option key={lib.id} value={lib.id}>
                    {lib.name} ({lib.code})
                  </option>
                ))}
              </select>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, accession, barcode…"
                aria-label="Search copies"
                className="h-9 min-w-[180px] flex-1 rounded-md border border-input bg-background px-3 text-xs"
              />
              <button
                type="button"
                onClick={() => setSelected(new Set(filtered.map((c) => c.id)))}
                className="inline-flex h-9 items-center rounded-md border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-muted"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="inline-flex h-9 items-center rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-muted-foreground hover:bg-muted"
              >
                Clear
              </button>
            </div>

            {loading ? (
              <LibrarySkeleton rows={5} />
            ) : filtered.length === 0 ? (
              <LibraryEmptyState
                title="No physical copies available"
                description="Register copies with barcodes first to generate printable label sheets."
              />
            ) : (
              <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
                {filtered.map((copy) => {
                  const checked = selected.has(copy.id);
                  return (
                    <li key={copy.id} className="flex items-center gap-3 py-2">
                      <input
                        id={`bc-${copy.id}`}
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (next.has(copy.id)) next.delete(copy.id);
                            else next.add(copy.id);
                            return next;
                          })
                        }
                        className="size-4 accent-primary"
                      />
                      <label htmlFor={`bc-${copy.id}`} className="min-w-0 flex-1 cursor-pointer">
                        <p className="truncate text-xs font-medium text-foreground">{copy.edition.title.title}</p>
                        <p className="tabular-nums truncate font-mono text-[11px] text-muted-foreground">
                          {copy.barcode} · {copy.accessionNumber}
                          {copy.rack || copy.shelf ? ` · ${[copy.rack, copy.shelf].filter(Boolean).join(" / ")}` : ""}
                        </p>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </LibrarySection>
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-5">
          <LibrarySection title="Label sheet layout">
            <div className="space-y-3 text-xs">
              <label className="grid gap-1 font-medium">
                Print preset
                <select
                  value={preset}
                  onChange={(e) => setPreset(e.target.value as BarcodeLabelPresetId)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs font-normal"
                >
                  {Object.values(BARCODE_LABEL_PRESETS).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={showTitle} onChange={(e) => setShowTitle(e.target.checked)} className="size-4 accent-primary" />
                <span>Include abbreviated book title</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={showLocation} onChange={(e) => setShowLocation(e.target.checked)} className="size-4 accent-primary" />
                <span>Include rack / shelf location</span>
              </label>
            </div>
          </LibrarySection>

          <LibrarySection title="Live Code 128B preview" meta="Showing up to 6 selected labels">
            {previewItems.length === 0 ? (
              <p className="text-xs text-muted-foreground">Select at least one physical copy to preview its scannable label.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {previewItems.map((item) => (
                  <div key={item.id} className="rounded-md border border-border bg-white p-2.5 text-[#18221e]">
                    {showTitle ? (
                      <p className="truncate text-[10px] font-medium text-[#4b5a53]">{item.edition.title.title}</p>
                    ) : null}
                    <Code128BarcodeSvg value={item.barcode} height={34} className="mt-1 w-full" />
                    <p className="truncate text-center text-[9px] text-[#58665f]">
                      {item.accessionNumber}
                      {showLocation && (item.rack || item.shelf)
                        ? ` · ${[item.rack, item.shelf].filter(Boolean).join("/")}`
                        : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </LibrarySection>
        </div>
      </div>
    </div>
  );
}
