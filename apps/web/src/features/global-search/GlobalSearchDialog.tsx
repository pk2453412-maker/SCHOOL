"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock3, Search, ShieldAlert, X } from "lucide-react";
import { Badge, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input } from "@arclivo/ui";
import type { GlobalSearchResponse, GlobalSearchResultItem } from "@/server/search/search.service";

export function GlobalSearchDialog({
  schoolId,
  open,
  onOpenChange,
  demoItems,
}: {
  schoolId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  demoItems?: GlobalSearchResultItem[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [response, setResponse] = useState<GlobalSearchResponse | null>(null);
  const [recentQueries, setRecentQueries] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const storageKey = `arclivo:recent-searches:${schoolId}`;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      void Promise.resolve().then(() => setRecentQueries(saved ? (JSON.parse(saved) as string[]) : []));
    } catch {
      void Promise.resolve().then(() => setRecentQueries([]));
    }
  }, [open, storageKey]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      void Promise.resolve().then(() => {
        setResponse(null);
        setErrorMsg(null);
        setLoading(false);
      });
      return;
    }

    if (demoItems) {
      const needle = trimmed.toLowerCase();
      const matched = demoItems.filter(
        (item) =>
          item.title.toLowerCase().includes(needle) ||
          item.subtitle.toLowerCase().includes(needle),
      );
      void Promise.resolve().then(() => {
        setResponse({
          query: trimmed,
          totalCount: matched.length,
          truncated: false,
          sensitiveQueryBlocked: false,
          groups:
            matched.length > 0
              ? [{ category: "navigation", label: "Demo results", items: matched.slice(0, 12) }]
              : [],
          plannedAdapters: [],
        });
        setActiveIndex(0);
      });
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/v1/school/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        const json = await res.json();
        if (!res.ok) {
          setErrorMsg(json?.error?.message ?? "Unable to complete search.");
          setResponse(null);
          return;
        }
        setResponse(json.data as GlobalSearchResponse);
        setActiveIndex(0);
      } catch (error) {
        if ((error as { name?: string })?.name !== "AbortError") {
          setErrorMsg("Search request interrupted. Please try again.");
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query, open, demoItems]);

  const flatItems = useMemo(
    () => (response ? response.groups.flatMap((g) => g.items) : []),
    [response],
  );

  const navigateToItem = (item: GlobalSearchResultItem) => {
    if (!response?.sensitiveQueryBlocked && query.trim().length >= 2) {
      try {
        const next = [query.trim(), ...recentQueries.filter((q) => q !== query.trim())].slice(0, 5);
        window.sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
    onOpenChange(false);
    router.push(item.href);
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (flatItems.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((idx) => (idx + 1) % flatItems.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((idx) => (idx - 1 + flatItems.length) % flatItems.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const selected = flatItems[activeIndex];
      if (selected) navigateToItem(selected);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Global school ERP search</DialogTitle>
          <DialogDescription>Search authorized modules, branches, pages, notices, admissions, and tickets.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
          <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search modules, branches, users, pages, admissions, tickets..."
            aria-label="Global school search input"
            className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search query"
              className="rounded p-1 text-muted-foreground hover:bg-muted"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[24rem] overflow-y-auto p-2">
          {loading && (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              Searching authorized school records...
            </p>
          )}

          {!loading && errorMsg && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive" role="alert">
              {errorMsg}
            </p>
          )}

          {!loading && response?.sensitiveQueryBlocked && (
            <div className="flex items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-3 text-xs text-muted-foreground">
              <ShieldAlert className="size-4 shrink-0 text-amber-500" aria-hidden="true" />
              <span>Sensitive credentials, secrets, and identity documents are excluded from search indexing.</span>
            </div>
          )}

          {!loading && !query.trim() && recentQueries.length > 0 && (
            <div className="space-y-1 p-1">
              <p className="flex items-center gap-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Clock3 className="size-3" aria-hidden="true" />
                Recent searches
              </p>
              <div className="flex flex-wrap gap-1.5 px-2 pt-1">
                {recentQueries.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuery(q)}
                    className="rounded-md border border-border bg-card px-2 py-1 text-xs hover:bg-muted"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!loading && !query.trim() && recentQueries.length === 0 && (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              Type at least 2 characters to search across your authorized school workspace.
            </p>
          )}

          {!loading && query.trim() && response && !response.sensitiveQueryBlocked && response.groups.length === 0 && (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              No authorized matches found for &ldquo;{response.query}&rdquo;.
            </p>
          )}

          {!loading && response && response.groups.length > 0 && (
            <div className="space-y-3">
              {response.groups.map((group) => (
                <div key={group.category} className="space-y-1">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </p>
                  {group.items.map((item) => {
                    const highlighted = flatItems.indexOf(item) === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateToItem(item)}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition ${
                          highlighted ? "bg-primary/10 text-primary" : "hover:bg-muted"
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-foreground">{item.title}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">{item.subtitle}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {item.badge && <Badge variant="outline" className="text-[10px]">{item.badge}</Badge>}
                          <ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
          <span>Use ↑ ↓ to navigate, Enter to open</span>
          <Link
            href={query.trim() ? `/portal/search?q=${encodeURIComponent(query.trim())}` : "/portal/search"}
            onClick={() => onOpenChange(false)}
            className="font-medium text-primary hover:underline"
          >
            Open full search page
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
