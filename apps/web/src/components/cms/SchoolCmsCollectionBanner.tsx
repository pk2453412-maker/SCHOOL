"use client";

import Link from "next/link";
import { Database, ExternalLink, Layers, Sparkles } from "lucide-react";
import { Badge } from "@arclivo/ui";

const CMS_NAV_ITEMS = [
  { key: "overview", label: "Overview", path: "" },
  { key: "school-info", label: "School & Principal", path: "/school-info" },
  { key: "notices", label: "News & Notices", path: "/notices" },
  { key: "events", label: "Events", path: "/events" },
  { key: "profiles", label: "Faculty & Staff", path: "/profiles" },
  { key: "facilities", label: "Facilities", path: "/facilities" },
  { key: "gallery", label: "Gallery Albums", path: "/gallery" },
  { key: "academics", label: "Academics", path: "/academics" },
  { key: "achievements", label: "Achievements", path: "/achievements" },
  { key: "testimonials", label: "Testimonials", path: "/testimonials" },
  { key: "downloads", label: "Downloads", path: "/downloads" },
  { key: "admissions-settings", label: "Admissions Info", path: "/admissions" },
  { key: "media-consent", label: "Media Consent", path: "/media-consent" },
] as const;

export function SchoolCmsCollectionBanner({
  mode,
  basePath,
}: {
  mode: string;
  basePath: "/website" | "/portal/website";
}) {
  const cmsRoot = basePath === "/portal/website" ? "/portal/cms" : "/cms";
  const builderUrl = `${basePath}/builder`;
  const mediaUrl = `${basePath}/media`;

  return (
    <div className="space-y-3" data-testid="cms-collection-studio-banner">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-xs">
        <div className="flex items-start gap-2.5">
          <Database size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
              <span>Reusable School Content Collections</span>
              <Badge variant="outline" className="text-[10px]">School-Isolated</Badge>
            </div>
            <p className="text-muted-foreground">
              Records published/approved here sync directly into connected Website Builder sections (Faculty, Notices,
              Events, Facilities, Gallery, Testimonials, Downloads, and Achievements) — update once, reflect everywhere.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={mediaUrl}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 font-medium hover:bg-muted"
          >
            <Layers size={13} aria-hidden="true" />
            Media Library
          </Link>
          <Link
            href={builderUrl}
            className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 font-medium text-primary-foreground hover:opacity-95"
          >
            <Sparkles size={13} aria-hidden="true" />
            Connect in Visual Builder
            <ExternalLink size={12} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <nav aria-label="CMS content collections" className="flex flex-wrap gap-1.5">
        {CMS_NAV_ITEMS.map((item) => {
          const href = `${cmsRoot}${item.path}`;
          const active = mode === item.key;
          return (
            <Link
              key={item.key}
              href={href}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
