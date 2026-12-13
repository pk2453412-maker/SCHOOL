"use client";

import Link from "next/link";
import { ExternalLink, Globe } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import type { MetricResult } from "@/server/dashboard/dashboard.service";
import { MetricUnavailableState } from "./MetricUnavailableState";

export function WebsiteOverview({ metric }: { metric: MetricResult }) {
  if (metric.status !== "AVAILABLE") {
    return (
      <MetricUnavailableState
        title="Website publication & SEO"
        reason={metric.reason}
        isPlanned={false}
        isError={metric.status === "ERROR"}
      />
    );
  }

  const meta = (metric.meta ?? {}) as {
    templateKey?: string;
    publicationStatus?: string;
    publishedAt?: string | null;
    pagesCount?: number;
    releasesCount?: number;
    primaryDomain?: string | null;
    seoScore?: number | null;
  };

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Globe className="size-4 text-primary" aria-hidden="true" />
          Website publication & SEO
        </CardTitle>
        <Badge variant={meta.publicationStatus === "PUBLISHED" ? "default" : "secondary"}>
          {meta.publicationStatus ?? "UNPUBLISHED"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <p className="text-muted-foreground">Template</p>
            <p className="font-medium text-foreground">{meta.templateKey ?? "Default"}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Pages</p>
            <p className="font-medium tabular-nums text-foreground">{meta.pagesCount ?? 0}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Releases</p>
            <p className="font-medium tabular-nums text-foreground">{meta.releasesCount ?? 0}</p>
          </div>
          <div>
            <p className="text-muted-foreground">SEO score</p>
            <p className="font-medium tabular-nums text-foreground">
              {meta.seoScore !== null && meta.seoScore !== undefined ? `${meta.seoScore}/100` : "Not audited"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
          <span className="truncate text-muted-foreground">
            Domain: {meta.primaryDomain ?? "Default school subdomain"}
          </span>
          <div className="flex items-center gap-3">
            <Link href="/portal/website/builder" className="font-medium text-primary hover:underline">
              Builder
            </Link>
            <Link href="/portal/website/seo" className="font-medium text-primary hover:underline">
              SEO
            </Link>
            <Link href="/portal/website" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
              Overview <ExternalLink className="size-3" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
