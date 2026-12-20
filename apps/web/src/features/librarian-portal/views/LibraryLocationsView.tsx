"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, RotateCcw } from "lucide-react";
import { libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryPageHeader,
  LibrarySection,
  LibrarySkeleton,
  useLibraryT,
} from "../LibrarianPrimitives";

type LocationRow = {
  key: string;
  libraryId: string;
  libraryName: string;
  rack: string;
  shelf: string;
  total: number;
  available: number;
  onLoan: number;
  reserved: number;
  issues: number;
};

export function LibraryLocationsView() {
  const { t } = useLibraryT();
  const [libraries, setLibraries] = useState<LibraryRecord[]>([]);
  const [libraryId, setLibraryId] = useState("");
  const [locations, setLocations] = useState<LocationRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (selectedLib?: string) => {
    setLoading(true);
    setError(null);
    try {
      const libData = await libraryFetch<{ libraries: LibraryRecord[] }>("/api/v1/school/library/libraries");
      setLibraries(libData.libraries);
      const q = selectedLib ? `?libraryId=${encodeURIComponent(selectedLib)}` : "";
      const locData = await libraryFetch<{ locations: LocationRow[] }>(`/api/v1/school/library/locations${q}`);
      setLocations(locData.locations);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load shelf locations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load(libraryId || undefined));
  }, [libraryId, load]);

  const filtered = locations.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      l.rack.toLowerCase().includes(q) ||
      l.shelf.toLowerCase().includes(q) ||
      l.libraryName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <LibraryPageHeader
        eyebrow={t("Catalog & Inventory")}
        title={t("Shelves & Locations")}
        subtitle="Live inventory distribution grouped by library, rack, and shelf."
        action={
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by library"
              value={libraryId}
              onChange={(e) => setLibraryId(e.target.value)}
              className="h-9 rounded-md border border-input bg-card px-3 text-xs text-foreground"
            >
              <option value="">All authorized libraries</option>
              {libraries.map((lib) => (
                <option key={lib.id} value={lib.id}>
                  {lib.name} ({lib.code})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void load(libraryId || undefined)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        }
      />

      {error ? <LibraryErrorState message={error} onRetry={() => void load(libraryId || undefined)} /> : null}

      <LibrarySection title="Location summary" meta={`${filtered.length} rack/shelf locations`}>
        <div className="mb-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter rack, shelf, or library…"
            aria-label="Filter locations"
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs sm:max-w-xs"
          />
        </div>

        {loading ? (
          <LibrarySkeleton rows={5} />
        ) : filtered.length === 0 ? (
          <LibraryEmptyState
            title="No shelf locations yet"
            description="Assign rack and shelf fields when registering or relocating physical copies."
            action={
              <Link
                href="/portal/library/copies"
                className="inline-flex min-h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                Open Book Copies
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-border text-[11px] font-medium text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Library</th>
                  <th className="py-2 pr-3">Rack</th>
                  <th className="py-2 pr-3">Shelf</th>
                  <th className="py-2 pr-3 text-right">Total</th>
                  <th className="py-2 pr-3 text-right">Available</th>
                  <th className="py-2 pr-3 text-right">On Loan</th>
                  <th className="py-2 pr-3 text-right">Reserved</th>
                  <th className="py-2 text-right">Issues / Lost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((loc) => (
                  <tr key={loc.key} className="hover:bg-[var(--library-surface-subtle)]">
                    <td className="py-2.5 pr-3 font-medium text-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="size-3.5 text-primary" aria-hidden="true" />
                        {loc.libraryName}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-foreground">{loc.rack}</td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{loc.shelf}</td>
                    <td className="tabular-nums py-2.5 pr-3 text-right font-semibold text-foreground">{loc.total}</td>
                    <td className="tabular-nums py-2.5 pr-3 text-right text-[var(--success)]">{loc.available}</td>
                    <td className="tabular-nums py-2.5 pr-3 text-right text-foreground">{loc.onLoan}</td>
                    <td className="tabular-nums py-2.5 pr-3 text-right text-[var(--warning)]">{loc.reserved}</td>
                    <td className="tabular-nums py-2.5 text-right text-[var(--destructive)]">{loc.issues}</td>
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
