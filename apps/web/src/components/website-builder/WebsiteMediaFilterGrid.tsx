"use client";

import { useMemo, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, NativeSelect } from "@arclivo/ui";
import type { EditorMediaAssetRecord } from "@arclivo/website-builder/editor";

export function WebsiteMediaFilterGrid({
  assets,
}: {
  assets: readonly EditorMediaAssetRecord[];
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [approvalFilter, setApprovalFilter] = useState<"all" | "approved" | "draft">("all");

  const categories = useMemo(
    () => Array.from(new Set(assets.map((a) => a.category).filter(Boolean))).sort(),
    [assets],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((asset) => {
      if (categoryFilter !== "all" && asset.category !== categoryFilter) return false;
      if (approvalFilter === "approved" && !asset.approvedForPublic) return false;
      if (approvalFilter === "draft" && asset.approvedForPublic) return false;
      if (!q) return true;
      return `${asset.filename} ${asset.alt} ${asset.category}`.toLowerCase().includes(q);
    });
  }, [assets, search, categoryFilter, approvalFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3">
        <Input
          type="search"
          placeholder="Search filename or alt text..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-9 max-w-xs"
          aria-label="Search school media library"
        />
        <NativeSelect
          aria-label="Filter media category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 w-40 text-xs"
        >
          <option value="all">All Categories ({assets.length})</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Filter approval status"
          value={approvalFilter}
          onChange={(e) => setApprovalFilter(e.target.value as "all" | "approved" | "draft")}
          className="h-9 w-40 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="approved">Approved for Public</option>
          <option value="draft">Draft Only</option>
        </NativeSelect>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No matching media assets found for this filter.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((asset) => (
            <Card key={asset.assetId}>
              <CardHeader>
                <CardTitle className="truncate text-sm">{asset.filename}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <img
                  src={asset.variants?.thumb ?? asset.url}
                  alt={asset.alt}
                  className="h-32 w-full rounded bg-muted object-cover"
                  loading="lazy"
                />
                <p className="line-clamp-2 text-muted-foreground">
                  Alt: {asset.alt?.trim() ? asset.alt : "Missing descriptive alt text"}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">{asset.category}</span>
                  <Badge variant={asset.approvedForPublic ? "success" : "secondary"}>
                    {asset.approvedForPublic ? "Approved" : "Draft Only"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
