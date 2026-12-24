"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, Input } from "@arclivo/ui";

type SearchResponse = {
  categories: { label: string; items: { id: string; label: string; detail?: string; href: string }[] }[];
  unavailable: number;
};

export function CompanySearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [result, setResult] = useState<{ query: string; data?: SearchResponse; error?: string }>();
  const q = query.trim();

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  useEffect(() => {
    if (!open || q.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/v1/platform/company/search?q=" + encodeURIComponent(q), { signal: controller.signal });
        const body = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setResult({ query: q, error: body.error?.message ?? "Search is unavailable." });
        } else {
          setResult({ query: q, data: body.data });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ query: q, error: "Search is unavailable. Please try again." });
      }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, q]);

  const current = result?.query === q ? result : undefined;
  return (
    <>
      <Button variant="outline" className="gap-2 px-2 sm:px-3" onClick={() => setOpen(true)} aria-label="Search company records">
        <Search size={16} /><span className="hidden sm:inline">Search</span>
        <kbd className="hidden text-xs text-muted-foreground xl:inline">Ctrl K</kbd>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="company-shell max-h-[85dvh] overflow-y-auto sm:max-w-xl">
          <DialogTitle>Search company records</DialogTitle>
          <DialogDescription>Search by school name, code, or record reference.</DialogDescription>
          <Input aria-label="Search terms" value={query} maxLength={80} onChange={(event) => setQuery(event.currentTarget.value)} />
          {!q && recent.length > 0 && <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Recent searches</p>
            <div className="flex flex-wrap gap-2">{recent.map((term) => <Button key={term} variant="outline" size="sm" onClick={() => setQuery(term)}>{term}</Button>)}</div>
          </div>}
          {q.length >= 2 && !current && <p role="status" className="text-sm text-muted-foreground">Searching…</p>}
          {current?.error && <p role="alert" className="text-sm text-destructive">{current.error}</p>}
          {current?.data && <div className="space-y-4" aria-live="polite">
            {current.data.categories.map((category) => <section key={category.label}>
              <h3 className="text-xs font-semibold text-muted-foreground">{category.label}</h3>
              <ul className="mt-1">{category.items.map((item) => <li key={item.id}>
                <Link onClick={() => {
                  setRecent((terms) => [q, ...terms.filter((term) => term !== q)].slice(0, 5));
                  setQuery("");
                  setOpen(false);
                }} href={item.href} className="block rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                  <span className="block break-words font-medium">{item.label}</span>
                  {item.detail && <span className="block break-words text-xs text-muted-foreground">{item.detail}</span>}
                </Link>
              </li>)}</ul>
            </section>)}
            {!current.data.categories.length && <p className="text-sm text-muted-foreground">No matching records.</p>}
            {!!current.data.unavailable && <p className="text-xs text-muted-foreground">Some search categories are unavailable.</p>}
          </div>}
        </DialogContent>
      </Dialog>
    </>
  );
}
