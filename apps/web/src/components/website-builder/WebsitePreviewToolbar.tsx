"use client";

import { useMemo, useState } from "react";
import {
  ExternalLink,
  Laptop,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
} from "lucide-react";
import {
  Badge,
  Button,
  NativeSelect,
  Separator,
} from "@arclivo/ui";
import {
  WebsiteRenderer,
  getPreviewViewportPreset,
  normalizePageSlug,
  previewViewportPresets,
  type PreviewViewportKey,
  type ReleaseSnapshot,
  type WebsiteRenderMode,
} from "@arclivo/website-builder";

export interface WebsitePreviewToolbarProps {
  snapshot: ReleaseSnapshot;
  schoolName: string;
  initialPageSlug?: string;
  mode?: WebsiteRenderMode;
  previewTokenEndpoint?: string;
  extraControls?: React.ReactNode;
}

function viewportIcon(key: PreviewViewportKey) {
  switch (key) {
    case "desktop":
      return <Monitor aria-hidden="true" size={15} />;
    case "laptop":
      return <Laptop aria-hidden="true" size={15} />;
    case "tablet":
      return <Tablet aria-hidden="true" size={15} />;
    case "mobile":
    case "small-mobile":
      return <Smartphone aria-hidden="true" size={15} />;
  }
}

export function WebsitePreviewToolbar({
  snapshot,
  schoolName,
  initialPageSlug = "",
  mode = "preview",
  previewTokenEndpoint,
  extraControls,
}: WebsitePreviewToolbarProps) {
  const [viewportKey, setViewportKey] = useState<PreviewViewportKey>("desktop");
  const [pageSlug, setPageSlug] = useState<string>(normalizePageSlug(initialPageSlug).slug);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [openingLink, setOpeningLink] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const preset = useMemo(() => getPreviewViewportPreset(viewportKey), [viewportKey]);

  const pageOptions = useMemo(
    () =>
      snapshot.pages.map((p) => ({
        value: normalizePageSlug(p.slug).slug,
        label: `${p.title} (${normalizePageSlug(p.slug).slug ? `/${normalizePageSlug(p.slug).slug}` : "/"})`,
      })),
    [snapshot.pages],
  );

  async function handleOpenShareablePreview() {
    if (!previewTokenEndpoint) return;
    setOpeningLink(true);
    setLinkError(null);
    try {
      const response = await fetch(previewTokenEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageSlug }),
      });
      const json = (await response.json()) as {
        data?: { previewToken?: string };
        error?: { message?: string };
      };
      if (!response.ok || !json.data?.previewToken) {
        setLinkError(json.error?.message ?? "Unable to create temporary preview link.");
        return;
      }
      const query = pageSlug ? `?page=${encodeURIComponent(pageSlug)}` : "";
      window.open(
        `/preview/website/${encodeURIComponent(json.data.previewToken)}${query}`,
        "_blank",
        "noopener,noreferrer",
      );
    } catch {
      setLinkError("Network error while creating temporary preview link.");
    } finally {
      setOpeningLink(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={mode === "published" ? "success" : "warning"}>
            {mode === "published" ? "Published snapshot" : "Draft preview"}
          </Badge>
          <Badge variant="outline">Template: {snapshot.website.templateKey}</Badge>
          <Separator orientation="vertical" className="hidden h-5 sm:block" />
          <label htmlFor="ws-preview-page-select" className="sr-only">
            Preview page
          </label>
          <NativeSelect
            id="ws-preview-page-select"
            value={pageSlug}
            onChange={(event) => setPageSlug(event.target.value)}
            className="h-9 min-w-44"
          >
            {pageOptions.map((option) => (
              <option key={option.value || "__home__"} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
          {extraControls}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Viewport size selector">
          {previewViewportPresets.map((item) => {
            const active = item.key === preset.key;
            return (
              <Button
                key={item.key}
                type="button"
                variant={active ? "primary" : "outline"}
                size="sm"
                aria-pressed={active}
                onClick={() => setViewportKey(item.key)}
                title={`${item.label} (${item.widthPx}px)`}
              >
                {viewportIcon(item.key)}
                <span className="hidden md:inline">{item.label}</span>
                <span className="text-[11px] opacity-80">{item.widthPx}px</span>
              </Button>
            );
          })}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRefreshNonce((n) => n + 1)}
            aria-label="Refresh preview render"
          >
            <RefreshCw aria-hidden="true" size={14} />
          </Button>

          {previewTokenEndpoint ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={openingLink}
              onClick={handleOpenShareablePreview}
            >
              <ExternalLink aria-hidden="true" size={14} />
              <span>{openingLink ? "Creating..." : "Open preview tab"}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {linkError ? (
        <p className="text-sm text-destructive" role="alert">
          {linkError}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-border bg-muted/40 p-4">
        <div
          key={refreshNonce}
          className="mx-auto overflow-hidden rounded-lg border border-border bg-background shadow-sm transition-all"
          style={{
            width: `${preset.widthPx}px`,
            maxWidth: preset.widthPx >= 1280 ? "100%" : `${preset.widthPx}px`,
            minWidth: preset.widthPx <= 768 ? `${preset.widthPx}px` : undefined,
          }}
        >
          <WebsiteRenderer
            snapshot={snapshot}
            schoolName={schoolName}
            pageSlug={pageSlug}
            mode={mode}
          />
        </div>
      </div>
    </div>
  );
}
