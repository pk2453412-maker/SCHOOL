"use client";

import { useState } from "react";
import { BarChart3, Calendar, Globe, Mail, MousePointerClick, Smartphone, Users } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
} from "@arclivo/ui";
import type { AggregatedAnalyticsSummary } from "@arclivo/website-builder";
import { WebsiteAnalyticsDashboard } from "@arclivo/website-builder/publishing-ui";

export interface EnrichedWebsiteAnalyticsData {
  analyticsEnabled: boolean;
  days: number;
  summary: AggregatedAnalyticsSummary;
  submittedApplicationsCount: number;
  admissionPageViews: number;
  contactPageViews: number;
  schoolAppViews: number;
  previousPeriodViews: number;
  referrerSources: Array<{ host: string; views: number }>;
  dailySeries: Array<{ date: string; pageViews: number; formSubmissions: number }>;
}

export function WebsiteAnalyticsStudio({
  websiteId,
  initialData,
}: {
  websiteId: string;
  initialData: EnrichedWebsiteAnalyticsData;
}) {
  const [data, setData] = useState<EnrichedWebsiteAnalyticsData>(initialData);
  const [days, setDays] = useState<number>(initialData.days || 30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleChangeRange(nextDays: number) {
    setDays(nextDays);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/websites/${websiteId}/analytics?days=${nextDays}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        data?: EnrichedWebsiteAnalyticsData;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "Could not load analytics period.");
      }
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load range.");
    } finally {
      setLoading(false);
    }
  }

  const maxDailyViews = Math.max(
    1,
    ...(data.dailySeries ?? []).map((d) => d.pageViews),
  );
  const prevDeltaPct =
    data.previousPeriodViews > 0
      ? Math.round(
          ((data.summary.totalPageViews - data.previousPeriodViews) / data.previousPeriodViews) * 100,
        )
      : null;

  return (
    <div className="space-y-6" data-testid="website-analytics-studio">
      {error ? <InlineAlert variant="danger" title="Analytics Notice" description={error} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold">Privacy-First Website Performance</div>
          <p className="text-xs text-muted-foreground">
            Aggregate anonymous page-view &amp; form conversion metrics only — zero personal tracking cookies or synthetic traffic.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-card p-1">
          <Calendar size={13} className="ml-2 mr-1 text-muted-foreground" aria-hidden="true" />
          {[7, 30, 90].map((d) => (
            <Button
              key={d}
              type="button"
              size="sm"
              variant={days === d ? "primary" : "outline"}
              disabled={loading}
              onClick={() => void handleChangeRange(d)}
            >
              Last {d} Days
            </Button>
          ))}
        </div>
      </div>

      {/* School-Specific Conversion Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Views ({days}d)</span>
              <Users size={14} aria-hidden="true" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold">{data.summary.totalPageViews}</span>
              {prevDeltaPct !== null ? (
                <Badge variant={prevDeltaPct >= 0 ? "success" : "warning"}>
                  {prevDeltaPct >= 0 ? `+${prevDeltaPct}%` : `${prevDeltaPct}%`} vs prior {days}d
                </Badge>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Admissions Visits</span>
              <MousePointerClick size={14} aria-hidden="true" />
            </div>
            <div className="mt-1 text-2xl font-bold">{data.admissionPageViews}</div>
            <div className="text-[11px] text-muted-foreground">
              {data.submittedApplicationsCount} online application(s)
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Contact Page Visits</span>
              <Mail size={14} aria-hidden="true" />
            </div>
            <div className="mt-1 text-2xl font-bold">{data.contactPageViews}</div>
            <div className="text-[11px] text-muted-foreground">
              {data.summary.totalContactSubmissions} contact message(s)
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Form Submissions</span>
              <BarChart3 size={14} aria-hidden="true" />
            </div>
            <div className="mt-1 text-2xl font-bold">
              {data.summary.totalEnquirySubmissions + data.summary.totalContactSubmissions}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {data.summary.totalEnquirySubmissions} enquiry · {data.summary.totalContactSubmissions} contact
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>School App &amp; Downloads</span>
              <Smartphone size={14} aria-hidden="true" />
            </div>
            <div className="mt-1 text-2xl font-bold">{data.schoolAppViews}</div>
            <div className="text-[11px] text-muted-foreground">App/brochure page visits</div>
          </CardContent>
        </Card>
      </div>

      {/* Date-Wise Traffic Trend & Traffic Sources */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Date-Wise Traffic Trend (Last {days} Days)</CardTitle>
            <p className="text-xs text-muted-foreground">Daily anonymous public page views and form submissions.</p>
          </CardHeader>
          <CardContent>
            {data.dailySeries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                No daily analytics records collected in this date range yet. Once your public website receives visits,
                verified daily trends will appear here automatically.
              </div>
            ) : (
              <div className="space-y-2">
                {data.dailySeries.slice(-14).map((row) => (
                  <div key={row.date} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-3 font-mono text-muted-foreground">{row.date}</span>
                    <div className="col-span-7 h-3 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${Math.max(4, Math.round((row.pageViews / maxDailyViews) * 100))}%` }}
                      />
                    </div>
                    <span className="col-span-2 text-right font-semibold tabular-nums">
                      {row.pageViews}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe size={16} aria-hidden="true" />
              Traffic Sources
            </CardTitle>
            <p className="text-xs text-muted-foreground">Top anonymized external referrer domains.</p>
          </CardHeader>
          <CardContent>
            {data.referrerSources.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">
                No external referrer hosts recorded yet (direct / bookmarks or no traffic collected).
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {data.referrerSources.map((src) => (
                  <li key={src.host} className="flex items-center justify-between border-b border-border/50 pb-1.5">
                    <span className="truncate font-medium">{src.host}</span>
                    <span className="font-semibold tabular-nums">{src.views}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Underlying Shared Analytics Dashboard (Devices & Popular Pages) */}
      <WebsiteAnalyticsDashboard
        summary={data.summary}
        analyticsEnabled={data.analyticsEnabled}
      />
    </div>
  );
}
