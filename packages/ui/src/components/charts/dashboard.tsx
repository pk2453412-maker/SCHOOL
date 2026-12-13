"use client";

import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../button";
import { Card, CardContent, CardHeader, CardTitle } from "../card";
import { DashboardSkeleton, Skeleton } from "../feedback";
import { Progress } from "../primitives/progress";
import { Sparkline } from "./charts";

export { DashboardSkeleton };

export function DashboardGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

export function TrendIndicator({
  value,
  period = "from previous period",
}: {
  value: number;
  period?: string;
}) {
  const positive = value > 0;
  const negative = value < 0;
  const Icon = positive ? ArrowUpRight : negative ? ArrowDownRight : Minus;
  const tone = positive ? "text-success" : negative ? "text-destructive" : "text-muted-foreground";
  const spokenDirection = positive ? "increased" : negative ? "decreased" : "unchanged";

  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium ${tone}`}
      aria-label={`${spokenDirection} ${Math.abs(value)} percent ${period}`}
    >
      <Icon aria-hidden="true" size={14} />
      {Math.abs(value).toFixed(1)}%
      <span className="sr-only"> {spokenDirection} {period}</span>
    </span>
  );
}

export interface MetricCardProps {
  title: string;
  value: string | number;
  description?: string;
  trend?: number;
  trendPeriod?: string;
  icon?: LucideIcon;
  sparkline?: number[];
  loading?: boolean;
  error?: string;
}

export function MetricCard({
  title,
  value,
  description,
  trend,
  trendPeriod,
  icon: Icon,
  sparkline,
  loading = false,
  error,
}: MetricCardProps) {
  if (loading) {
    return (
      <Card className="space-y-3 p-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-28" />
        <Skeleton className="h-3 w-36" />
      </Card>
    );
  }
  if (error) {
    return (
      <Card role="alert" className="p-5">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-2 text-xs text-destructive">{error}</p>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="mt-2 text-2xl font-semibold leading-8 tabular-nums tracking-tight text-foreground">
            {value}
          </p>
        </div>
        {Icon && (
          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
            <Icon aria-hidden="true" size={17} />
          </span>
        )}
      </div>
      <div className="mt-3 flex min-h-5 items-center justify-between gap-3">
        {trend !== undefined ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <TrendIndicator value={trend} period={trendPeriod} />
            {description && <span className="text-xs text-muted-foreground">{description}</span>}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
        {sparkline && <div className="w-20"><Sparkline values={sparkline} label={`${title} trend`} height={32} /></div>}
      </div>
    </Card>
  );
}

export function StatCard(props: MetricCardProps) {
  return <MetricCard {...props} />;
}

export function QuickActionCard({
  title,
  description,
  href,
  icon: Icon,
}: {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
}) {
  return (
    <a
      href={href}
      className="group flex min-h-24 items-start gap-3 rounded-lg border border-border bg-card p-4 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
        <Icon aria-hidden="true" size={17} />
      </span>
      <span>
        <span className="block text-sm font-medium text-foreground">{title}</span>
        <span className="mt-1 block text-xs leading-5 text-muted-foreground">{description}</span>
      </span>
    </a>
  );
}

export function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: ReactNode;
  description?: string;
  icon?: LucideIcon;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between">
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        </div>
        {Icon && <Icon aria-hidden="true" className="size-4 text-muted-foreground" />}
      </CardHeader>
      <CardContent><div className="text-xl font-semibold tabular-nums">{value}</div></CardContent>
    </Card>
  );
}

export function ProgressCard({
  title,
  value,
  description,
  displayValue = `${Math.round(value)}%`,
}: {
  title: string;
  value: number;
  description?: string;
  displayValue?: string;
}) {
  const boundedValue = Math.min(100, Math.max(0, value));

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{title}</CardTitle>
        <span className="text-sm font-medium tabular-nums">{displayValue}</span>
      </CardHeader>
      <CardContent>
        <Progress aria-label={title} value={boundedValue} />
        {description && <p className="mt-2 text-xs text-muted-foreground">{description}</p>}
      </CardContent>
    </Card>
  );
}

export function ComparisonCard({
  title,
  current,
  previous,
  currentLabel = "Current period",
  previousLabel = "Previous period",
}: {
  title: string;
  current: string | number;
  previous: string | number;
  currentLabel?: string;
  previousLabel?: string;
}) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-muted-foreground">{currentLabel}</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{current}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{previousLabel}</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{previous}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function ActivityFeed({
  items,
  title = "Recent activity",
}: {
  title?: string;
  items: Array<{ id: string; title: string; detail: string; time: string; icon?: LucideIcon }>;
}) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">No recent activity.</p>
        ) : (
          <ol className="space-y-4">
            {items.map(({ id, title: itemTitle, detail, time, icon: Icon }) => (
              <li key={id} className="flex gap-3">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                  {Icon ? <Icon aria-hidden="true" size={15} /> : <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{itemTitle}</p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{detail}</p>
                </div>
                <time className="shrink-0 text-xs text-muted-foreground">{time}</time>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

export function RecentRecords({
  title = "Recent records",
  children,
  href,
  linkLabel = "View all",
}: {
  title?: string;
  children: ReactNode;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{title}</CardTitle>
        {href && <Button asChild variant="link" size="sm"><a href={href}>{linkLabel}</a></Button>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function DashboardSection({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
