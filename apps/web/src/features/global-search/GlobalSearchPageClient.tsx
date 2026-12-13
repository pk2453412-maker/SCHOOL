"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NativeSelect } from "@arclivo/ui";
import type { GlobalSearchResponse } from "@/server/search/search.service";

export function GlobalSearchPageClient({
  initialQuery,
  initialCategory,
  initialResult,
}: {
  initialQuery: string;
  initialCategory: string;
  initialResult: GlobalSearchResponse;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<GlobalSearchResponse>(initialResult);

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      params.set("q", query);
      if (category) params.set("category", category);
      const res = await fetch(`/api/v1/school/search?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Search failed.");
        return;
      }
      setResult(json.data as GlobalSearchResponse);
    } catch {
      setErrorMsg("Unable to execute search request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="p-4">
          <form onSubmit={runSearch} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                placeholder="Search across authorized navigation, branches, users, pages, notices, admissions, and tickets..."
                className="pl-9"
              />
            </div>
            <NativeSelect value={category} onChange={(e) => setCategory(e.currentTarget.value)} className="sm:w-48">
              <option value="">All categories</option>
              <option value="navigation">Navigation & modules</option>
              <option value="settings">Settings</option>
              <option value="branches">Branches</option>
              <option value="users">Users</option>
              <option value="pages">Website pages</option>
              <option value="notices">Public notices</option>
              <option value="events">Events</option>
              <option value="admissions">Admissions</option>
              <option value="support">Support tickets</option>
              <option value="billing">Invoices</option>
            </NativeSelect>
            <Button type="submit" disabled={loading}>
              {loading ? "Searching..." : "Search"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {errorMsg}
        </div>
      )}

      {result.sensitiveQueryBlocked && (
        <EmptyState
          title="Sensitive search term blocked"
          description="Passwords, tokens, secrets, and identity numbers are excluded from school ERP search."
        />
      )}

      {!result.sensitiveQueryBlocked && result.query && result.groups.length === 0 && (
        <EmptyState
          title="No authorized results found"
          description={`No accessible school records matched "${result.query}". Try a different term or check branch scope.`}
        />
      )}

      {result.groups.map((group) => (
        <Card key={group.category}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              {group.label} ({group.items.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {group.items.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-muted/60"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{item.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.badge && <Badge variant="secondary">{item.badge}</Badge>}
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      ))}

      {result.plannedAdapters.length > 0 && (
        <Card className="border-dashed">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Planned future search sources
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {result.plannedAdapters.map((adapter) => (
              <Badge key={adapter.key} variant="outline" className="text-xs text-muted-foreground">
                {adapter.label}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
