"use client";

import Link from "next/link";
import { Activity, Calendar, CheckSquare, FileEdit } from "lucide-react";
import {
  AreaChartWidget,
  Badge,
  BarChartWidget,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DonutChartWidget,
} from "@arclivo/ui";
import type { RenderedDashboardWidget } from "@/server/dashboard/dashboard.service";
import { AdmissionOverview } from "./AdmissionOverview";
import { ErpMetricCard } from "./MetricCard";
import { MetricUnavailableState } from "./MetricUnavailableState";
import { SchoolSetupChecklist } from "./SchoolSetupChecklist";
import { SubscriptionOverview } from "./SubscriptionOverview";
import { SupportOverview } from "./SupportOverview";
import { UsageOverview } from "./UsageOverview";
import { WebsiteOverview } from "./WebsiteOverview";

export function DashboardWidgetRenderer({
  widget,
  dateLabel,
}: {
  widget: RenderedDashboardWidget;
  dateLabel: string;
}) {
  const { metric } = widget;
  const isPlanned = widget.implementationStatus === "PLANNED";

  if (metric.status !== "AVAILABLE") {
    return (
      <MetricUnavailableState
        title={widget.title}
        reason={metric.reason}
        isPlanned={isPlanned}
        isError={metric.status === "ERROR"}
        definition={metric.definition ?? widget.description}
      />
    );
  }

  switch (widget.widgetKey) {
    case "website.status_overview":
      return <WebsiteOverview metric={metric} />;
    case "admissions.application_status_breakdown":
      return <AdmissionOverview metric={metric} />;
    case "subscription.plan_overview":
      return <SubscriptionOverview metric={metric} />;
    case "subscription.storage_usage":
      return <UsageOverview metric={metric} />;
    case "support.open_tickets":
      return <SupportOverview metric={metric} />;
    case "setup.school_checklist":
      return <SchoolSetupChecklist metric={metric} />;

    case "admissions.applications_over_time":
    case "website.traffic_summary":
    case "attendance.monthly_trend": {
      const isTraffic = widget.widgetKey === "website.traffic_summary";
      const isAttendanceTrend = widget.widgetKey === "attendance.monthly_trend";
      const data = metric.chartData ?? [];
      return (
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="text-sm font-medium">{widget.title}</CardTitle>
              <p className="text-xs text-muted-foreground">{metric.subtitle}</p>
            </div>
            <Badge variant="outline" className="text-[10px]">{dateLabel}</Badge>
          </CardHeader>
          <CardContent>
            <AreaChartWidget
              data={data}
              xKey="label"
              series={
                isAttendanceTrend
                  ? [{ key: "rate", label: "Present %" }]
                  : isTraffic
                    ? [{ key: "views", label: "Page views" }]
                    : [
                        { key: "submitted", label: "Submitted" },
                        { key: "accepted", label: "Accepted next step" },
                      ]
              }
              showLegend={!isTraffic && !isAttendanceTrend}
              height={220}
              label={widget.title}
            />
          </CardContent>
        </Card>
      );
    }

    case "academics.teacher_workload":
    case "hr.department_breakdown":
    case "students.by_class": {
      const chartData = (metric.chartData ?? []).map((row) => ({
        name: String(row.name ?? "Category"),
        count: Number(row.count ?? row.value ?? 0),
      }));
      return (
        <Card className="h-full">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{widget.title}</CardTitle>
            <p className="text-xs text-muted-foreground">{metric.subtitle}</p>
          </CardHeader>
          <CardContent>
            <BarChartWidget
              data={chartData}
              xKey="name"
              series={[{ key: "count", label: "Headcount" }]}
              height={210}
              label={widget.title}
            />
          </CardContent>
        </Card>
      );
    }

    case "admissions.enquiries_by_branch": {
      return (
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="text-sm font-medium">{widget.title}</CardTitle>
              <p className="text-xs text-muted-foreground">{metric.subtitle}</p>
            </div>
            <Badge variant="outline" className="text-[10px]">{dateLabel}</Badge>
          </CardHeader>
          <CardContent>
            <BarChartWidget
              data={metric.chartData ?? []}
              xKey="name"
              series={[{ key: "enquiries", label: "Enquiries" }]}
              height={210}
              label={widget.title}
            />
          </CardContent>
        </Card>
      );
    }

    case "website.cms_content_status": {
      const chartData = (metric.chartData ?? []).map((row) => ({
        name: String(row.name ?? "Status"),
        value: Number(row.count ?? row.value ?? 0),
      }));
      return (
        <Card className="h-full">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{widget.title}</CardTitle>
            <p className="text-xs text-muted-foreground">{metric.subtitle}</p>
          </CardHeader>
          <CardContent>
            <DonutChartWidget data={chartData} label={widget.title} height={210} />
          </CardContent>
        </Card>
      );
    }

    case "website.pending_content_approvals": {
      const items = (metric.items ?? []) as Array<{
        id: string;
        kind: string;
        title: string;
        href: string;
        createdAt: string;
      }>;
      return (
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <CheckSquare className="size-4 text-primary" aria-hidden="true" />
              {widget.title} ({metric.value})
            </CardTitle>
            <Link href="/portal/tasks" className="text-xs font-medium text-primary hover:underline">
              Pending tasks
            </Link>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {items.length === 0 ? (
              <p className="py-4 text-center text-muted-foreground">No pending content or release approvals.</p>
            ) : (
              <div className="divide-y divide-border">
                {items.map((item) => (
                  <Link key={item.id} href={item.href} className="flex items-center justify-between gap-2 py-2 hover:text-primary">
                    <span className="truncate font-medium text-foreground">{item.title}</span>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {item.kind === "WEBSITE_RELEASE" ? "Release" : "CMS"}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      );
    }

    case "website.recent_cms_activity": {
      const items = (metric.items ?? []) as Array<{
        id: string;
        title: string;
        moduleKey: string;
        status: string;
        updatedAt: string;
      }>;
      return (
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <FileEdit className="size-4 text-primary" aria-hidden="true" />
              {widget.title}
            </CardTitle>
            <Link href="/portal/website/cms" className="text-xs font-medium text-primary hover:underline">
              Open CMS
            </Link>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {items.length === 0 ? (
              <p className="py-4 text-center text-muted-foreground">No CMS edits recorded yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">{item.title}</p>
                      <p className="text-[11px] text-muted-foreground">{item.moduleKey}</p>
                    </div>
                    <Badge variant="secondary" className="shrink-0 text-[10px]">{item.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      );
    }

    case "calendar.upcoming_events": {
      const items = (metric.items ?? []) as Array<{
        id: string;
        title: string;
        category: string;
        startAt: string;
        venue: string | null;
      }>;
      return (
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Calendar className="size-4 text-primary" aria-hidden="true" />
              {widget.title}
            </CardTitle>
            <Link href="/portal/calendar" className="text-xs font-medium text-primary hover:underline">
              Full calendar
            </Link>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {items.length === 0 ? (
              <p className="py-4 text-center text-muted-foreground">No upcoming events in the next 45 days.</p>
            ) : (
              <div className="divide-y divide-border">
                {items.map((ev) => (
                  <Link key={ev.id} href="/portal/calendar" className="flex items-center justify-between gap-2 py-2 hover:text-primary">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">{ev.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {ev.startAt.slice(0, 10)}{ev.venue ? ` · ${ev.venue}` : ""}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-[10px]">{ev.category}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      );
    }

    case "activity.recent_school_activity": {
      const items = (metric.items ?? []) as Array<{
        id: string;
        action: string;
        entityType: string;
        actorName: string;
        createdAt: string;
      }>;
      return (
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Activity className="size-4 text-primary" aria-hidden="true" />
              {widget.title}
            </CardTitle>
            <Link href="/portal/activity" className="text-xs font-medium text-primary hover:underline">
              All activity
            </Link>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {items.length === 0 ? (
              <p className="py-4 text-center text-muted-foreground">No recent activity recorded.</p>
            ) : (
              <div className="divide-y divide-border">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">
                        {item.action.replace(/[._]/g, " ")}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {item.actorName} · {item.entityType}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {item.createdAt.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      );
    }

    default:
      return (
        <ErpMetricCard
          title={widget.title}
          description={widget.description}
          isPlanned={isPlanned}
          supportsDateFilter={widget.supportsDateFilter}
          dateLabel={dateLabel}
          metric={metric}
        />
      );
  }
}
