"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Save } from "lucide-react";
import { libraryFetch, type LibraryRecord } from "../LibraryClientApi";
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

type BookDetail = {
  id: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  language: string | null;
  recommendedGrade: string | null;
  authors: Array<{ author: { name: string } }>;
  editions: Array<{
    id: string;
    editionLabel: string | null;
    publisherName: string | null;
    publicationYear: number | null;
    isbn10: string | null;
    isbn13: string | null;
    category: { id: string; name: string } | null;
    copies: Array<{
      id: string;
      accessionNumber: string;
      barcode: string;
      status: string;
      condition: string;
      rack: string | null;
      shelf: string | null;
      library: { name: string; code: string };
    }>;
  }>;
  counts: {
    total: number;
    available: number;
    onLoan: number;
    reserved: number;
    damagedOrRepair: number;
    lost: number;
    withdrawn: number;
  };
};

export function LibraryBookDetailView({ titleId }: { titleId: string }) {
  const { t } = useLibraryT();
  const [book, setBook] = useState<BookDetail | null>(null);
  const [libraries, setLibraries] = useState<LibraryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bookRes, libRes] = await Promise.all([
        libraryFetch<{ book: BookDetail }>(`/api/v1/school/library/books/${encodeURIComponent(titleId)}`),
        libraryFetch<{ libraries: LibraryRecord[] }>("/api/v1/school/library/libraries"),
      ]);
      setBook(bookRes.book);
      setLibraries(libRes.libraries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load book details.");
    } finally {
      setLoading(false);
    }
  }, [titleId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function handleSaveMeta(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await libraryFetch(`/api/v1/school/library/books/${encodeURIComponent(titleId)}`, {
        method: "PATCH",
        body: {
          title: String(fd.get("title") ?? "").trim(),
          subtitle: String(fd.get("subtitle") ?? "").trim() || null,
          language: String(fd.get("language") ?? "").trim() || null,
          recommendedGrade: String(fd.get("recommendedGrade") ?? "").trim() || null,
          authorNames: String(fd.get("authors") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
        },
      });
      setNotice("Bibliographic record updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update book record.");
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkCopies(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await libraryFetch<{ created: Array<{ accessionNumber: string }> }>("/api/v1/school/library/copies/bulk", {
        method: "POST",
        body: {
          libraryId: String(fd.get("libraryId") ?? ""),
          editionId: String(fd.get("editionId") ?? ""),
          quantity: Number(fd.get("quantity") ?? 1),
          accessionPrefix: String(fd.get("accessionPrefix") ?? "LIB").trim() || "LIB",
          rack: String(fd.get("rack") ?? "").trim() || undefined,
          shelf: String(fd.get("shelf") ?? "").trim() || undefined,
          condition: String(fd.get("condition") ?? "NEW"),
        },
      });
      form.reset();
      setNotice(`Registered ${res.created.length} new physical copies (${res.created[0]?.accessionNumber ?? ""}…).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add physical copies.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LibrarySkeleton rows={6} />;
  if (error && !book) return <LibraryErrorState message={error} onRetry={() => void load()} />;
  if (!book) return <LibraryEmptyState title="Book not found" description="Return to the catalog directory." />;

  return (
    <div className="space-y-5">
      <Link href="/portal/library/catalog" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Back to Book Catalog
      </Link>

      <LibraryPageHeader
        eyebrow={book.authors.map((a) => a.author.name).join(", ") || "No author recorded"}
        title={book.title}
        subtitle={[book.subtitle, book.language, book.recommendedGrade].filter(Boolean).join(" · ") || "Bibliographic record"}
      />

      {error ? <LibraryErrorState message={error} /> : null}
      {notice ? (
        <div role="status" className="rounded-md border border-[var(--success)]/30 bg-[var(--accent)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-foreground)]">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <LibraryMetric label="Total Copies" value={book.counts.total} />
        <LibraryMetric label="Available" value={book.counts.available} tone="success" />
        <LibraryMetric label="On Loan" value={book.counts.onLoan} />
        <LibraryMetric label="Damaged / Lost" value={book.counts.damagedOrRepair + book.counts.lost} tone={book.counts.damagedOrRepair + book.counts.lost > 0 ? "warning" : "default"} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-5 lg:col-span-7">
          {book.editions.map((ed) => (
            <LibrarySection
              key={ed.id}
              title={ed.editionLabel || "Standard Edition"}
              meta={[ed.publisherName, ed.publicationYear, ed.isbn13 || ed.isbn10 ? `ISBN ${ed.isbn13 || ed.isbn10}` : "No ISBN", ed.category?.name].filter(Boolean).join(" · ")}
            >
              {ed.copies.length === 0 ? (
                <LibraryEmptyState title="No physical copies yet" description="Use the panel to register one or more copies for this edition." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left text-xs">
                    <thead className="border-b border-border text-[11px] font-medium text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3">Accession</th>
                        <th className="py-2 pr-3">Barcode</th>
                        <th className="py-2 pr-3">Location</th>
                        <th className="py-2 pr-3">Condition</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {ed.copies.map((c) => (
                        <tr key={c.id}>
                          <td className="tabular-nums py-2 pr-3 font-mono font-medium">{c.accessionNumber}</td>
                          <td className="tabular-nums py-2 pr-3 font-mono text-muted-foreground">{c.barcode}</td>
                          <td className="py-2 pr-3 text-muted-foreground">{[c.rack, c.shelf].filter(Boolean).join(" / ") || "—"}</td>
                          <td className="py-2 pr-3">{c.condition}</td>
                          <td className="py-2">
                            <LibraryStatusIndicator
                              label={c.status.replace("_", " ")}
                              tone={c.status === "AVAILABLE" ? "success" : c.status === "LOST" ? "error" : c.status === "ON_LOAN" ? "accent" : "warning"}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </LibrarySection>
          ))}
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-5">
          <LibrarySection title="Add multiple physical copies">
            <form onSubmit={(e) => void handleBulkCopies(e)} className="space-y-3 text-xs">
              <label className="grid gap-1 font-medium">
                Library
                <select name="libraryId" required className="h-9 rounded-md border border-input bg-background px-3 font-normal">
                  {libraries.map((lib) => (
                    <option key={lib.id} value={lib.id}>{lib.name}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 font-medium">
                Edition
                <select name="editionId" required className="h-9 rounded-md border border-input bg-background px-3 font-normal">
                  {book.editions.map((ed) => (
                    <option key={ed.id} value={ed.id}>{ed.editionLabel || "Standard Edition"}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 font-medium">
                  Quantity (1–100)
                  <input name="quantity" type="number" min={1} max={100} defaultValue={1} required className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
                <label className="grid gap-1 font-medium">
                  Accession prefix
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
                  <input name="shelf" placeholder="Shelf 01" className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
              </div>
              <button type="submit" disabled={busy} className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
                <Plus className="size-3.5" aria-hidden="true" />
                Register copies
              </button>
            </form>
          </LibrarySection>

          <LibrarySection title={t("Edit bibliographic record")}>
            <form onSubmit={(e) => void handleSaveMeta(e)} className="space-y-3 text-xs">
              <label className="grid gap-1 font-medium">
                Title
                <input name="title" required defaultValue={book.title} className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1 font-medium">
                Subtitle
                <input name="subtitle" defaultValue={book.subtitle ?? ""} className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1 font-medium">
                Authors (comma-separated)
                <input name="authors" defaultValue={book.authors.map((a) => a.author.name).join(", ")} className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 font-medium">
                  Language
                  <input name="language" defaultValue={book.language ?? ""} className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
                <label className="grid gap-1 font-medium">
                  Grade / Level
                  <input name="recommendedGrade" defaultValue={book.recommendedGrade ?? ""} className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
              </div>
              <button type="submit" disabled={busy} className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3.5 font-medium hover:bg-muted disabled:opacity-50">
                <Save className="size-3.5" aria-hidden="true" />
                Save changes
              </button>
            </form>
          </LibrarySection>
        </div>
      </div>
    </div>
  );
}
