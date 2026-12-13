"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import type { WebsiteComponentLifecycleStatus } from "@arclivo/website-builder";

export interface ComponentManagerItem {
  key: string;
  version: number;
  kind: "section" | "header" | "footer";
  category: string;
  displayName: string;
  description: string;
  editorFieldCount: number;
  tags: readonly string[];
  lifecycleStatus: WebsiteComponentLifecycleStatus;
  entitlementTier: "standard" | "premium";
  isPremium: boolean;
  displayOrder: number;
  thumbnailDataUri: string;
}

const CATEGORY_ORDER = [
  "all",
  "headers",
  "footers",
  "hero",
  "about",
  "academics",
  "facilities",
  "gallery",
  "testimonials",
  "admissions",
  "contact",
  "statistics",
  "announcements",
  "additional",
  "content",
  "community",
] as const;

export function ComponentLibraryManager({
  items: initialItems,
  detailBaseHref,
  categoriesHref,
  canEditMetadata = false,
}: {
  items: ComponentManagerItem[];
  detailBaseHref: string;
  categoriesHref?: string;
  canEditMetadata?: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const counts = useMemo(() => {
    const byCat: Record<string, number> = {};
    for (const item of items) {
      byCat[item.category] = (byCat[item.category] ?? 0) + 1;
    }
    return byCat;
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (statusFilter !== "all" && item.lifecycleStatus !== statusFilter) return false;
      if (tierFilter !== "all" && item.entitlementTier !== tierFilter) return false;
      if (!q) return true;
      return `${item.key} ${item.displayName} ${item.description} ${item.tags.join(" ")}`.toLowerCase().includes(q);
    });
  }, [category, items, search, statusFilter, tierFilter]);

  async function updateComponentMeta(
    key: string,
    patch: { lifecycleStatus?: WebsiteComponentLifecycleStatus; entitlementTier?: "standard" | "premium" },
  ) {
    setSavingKey(key);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/website-builder/components/${encodeURIComponent(key)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message || "Failed to update component metadata.");
      setItems((prev) =>
        prev.map((item) =>
          item.key === key
            ? {
                ...item,
                ...(patch.lifecycleStatus ? { lifecycleStatus: patch.lifecycleStatus } : {}),
                ...(patch.entitlementTier
                  ? { entitlementTier: patch.entitlementTier, isPremium: patch.entitlementTier === "premium" }
                  : {}),
              }
            : item,
        ),
      );
      setMessage({ kind: "success", text: `Updated metadata for ${key}.` });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Update failed." });
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="space-y-5">
      {message ? (
        <InlineAlert
          variant={message.kind === "success" ? "success" : "danger"}
          title={message.kind === "success" ? "Registry Metadata Saved" : "Update Failed"}
          description={message.text}
        />
      ) : null}

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search components by key, title, category, or tags..."
              aria-label="Search registered components"
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary lg:max-w-md"
            />
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter lifecycle status"
                className="h-9 rounded-md border border-border bg-background px-2.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="DRAFT">DRAFT</option>
                <option value="DEPRECATED">DEPRECATED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                aria-label="Filter tier"
                className="h-9 rounded-md border border-border bg-background px-2.5 text-xs"
              >
                <option value="all">All Tiers</option>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
              </select>
              <Badge variant="secondary">{filtered.length} / {items.length} components</Badge>
              {categoriesHref ? (
                <Link
                  href={categoriesHref}
                  className="inline-flex h-9 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                >
                  Category Matrix
                </Link>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_ORDER.filter((c) => c === "all" || (counts[c] ?? 0) > 0).map((cat) => (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={category === cat ? "primary" : "outline"}
                onClick={() => setCategory(cat)}
              >
                {cat} ({cat === "all" ? items.length : (counts[cat] ?? 0)})
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <Card key={item.key} className="flex flex-col justify-between">
            <CardHeader className="space-y-2 pb-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-sm">{item.displayName}</CardTitle>
                  <code className="mt-0.5 block text-[11px] text-muted-foreground">
                    {item.key}@{item.version}
                  </code>
                </div>
                <Badge
                  variant={
                    item.lifecycleStatus === "ACTIVE"
                      ? "success"
                      : item.lifecycleStatus === "DEPRECATED"
                        ? "warning"
                        : "secondary"
                  }
                >
                  {item.lifecycleStatus}
                </Badge>
              </div>
              <div className="overflow-hidden rounded-md border border-border bg-muted/20 p-2">
                <img
                  src={item.thumbnailDataUri}
                  alt={`${item.displayName} wireframe preview`}
                  className="h-16 w-full object-contain"
                  loading="lazy"
                />
              </div>
            </CardHeader>

            <CardContent className="space-y-3 text-xs">
              <p className="line-clamp-2 text-muted-foreground">{item.description}</p>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">{item.category}</Badge>
                {item.isPremium ? <Badge variant="warning">Premium</Badge> : <Badge variant="secondary">Standard</Badge>}
                <Badge variant="outline">{item.editorFieldCount} fields</Badge>
              </div>

              {canEditMetadata ? (
                <div className="grid grid-cols-2 gap-1.5 border-t border-border pt-2">
                  <select
                    value={item.lifecycleStatus}
                    disabled={savingKey === item.key}
                    onChange={(e) =>
                      updateComponentMeta(item.key, {
                        lifecycleStatus: e.target.value as WebsiteComponentLifecycleStatus,
                      })
                    }
                    aria-label={`Lifecycle status for ${item.key}`}
                    className="h-7 rounded border border-border bg-background px-1.5 text-[11px]"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="DEPRECATED">DEPRECATED</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                  <select
                    value={item.entitlementTier}
                    disabled={savingKey === item.key}
                    onChange={(e) =>
                      updateComponentMeta(item.key, {
                        entitlementTier: e.target.value as "standard" | "premium",
                      })
                    }
                    aria-label={`Tier for ${item.key}`}
                    className="h-7 rounded border border-border bg-background px-1.5 text-[11px]"
                  >
                    <option value="standard">Standard</option>
                    <option value="premium">Premium</option>
                  </select>
                </div>
              ) : null}

              <div className="pt-1">
                <Link
                  href={`${detailBaseHref}/${encodeURIComponent(item.key)}`}
                  className="inline-flex h-8 w-full items-center justify-center rounded-md border border-border text-xs font-medium hover:bg-muted"
                >
                  Inspect Component &amp; Schema
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
