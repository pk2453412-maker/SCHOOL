"use client";

import {
  Area,
  AreaChart as RechartsAreaChart,
  Bar,
  BarChart as RechartsBarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart as RechartsLineChart,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useReducedMotion } from "motion/react";
import { useId, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../card";
import { EmptyState, ErrorState, Skeleton } from "../feedback";
import { cn } from "../../lib/cn";

export type ChartValueFormat = "number" | "currency" | "percent";
export type ChartDatum = Record<string, string | number>;

export interface ChartSeries {
  key: string;
  label: string;
  color?: string;
}

export interface ChartCardProps {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function ChartCard({ title, description, action, children, className }: ChartCardProps) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader className="flex-row items-start justify-between">
        <div className="space-y-1">
          <CardTitle>{title}</CardTitle>
          {description && <p className="text-xs leading-5 text-muted-foreground">{description}</p>}
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function ChartLoading({ height = 260 }: { height?: number }) {
  return <Skeleton className="w-full" style={{ height }} />;
}

export function ChartEmpty({ label = "No data available" }: { label?: string }) {
  return (
    <div className="grid min-h-52 place-items-center">
      <EmptyState title={label} description="Data will appear here when it is available." />
    </div>
  );
}

export function ChartError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <ErrorState title="Chart unavailable" description={message} onRetry={onRetry} />;
}

function formatValue(value: unknown, format: ChartValueFormat, currencyCode = "USD"): string {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return String(value ?? "");
  if (format === "currency") {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currencyCode, maximumFractionDigits: 0 }).format(numeric);
  }
  if (format === "percent") return `${numeric}%`;
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(numeric);
}

export interface CartesianChartProps {
  data: ChartDatum[];
  xKey: string;
  series: ChartSeries[];
  height?: number;
  label: string;
  valueFormat?: ChartValueFormat;
  currencyCode?: string;
  showLegend?: boolean;
  className?: string;
}

function CartesianFrame({
  data,
  xKey,
  series,
  height = 260,
  label,
  valueFormat = "number",
  currencyCode = "USD",
  showLegend = false,
  className,
  children,
}: CartesianChartProps & { children(chartProps: { animate: boolean }): ReactNode }) {
  const reducedMotion = useReducedMotion();
  if (data.length === 0) return <ChartEmpty />;

  return (
    <div role="img" aria-label={label} className={cn("w-full min-w-0", className)}>
      <ResponsiveContainer width="100%" height={height} minWidth={0}>
        {children({ animate: !reducedMotion })}
      </ResponsiveContainer>
      {showLegend && (
        <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-2" aria-label="Chart legend">
          {series.map((item, index) => (
            <li key={item.key} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: item.color ?? `var(--chart-${(index % 5) + 1})` }}
                aria-hidden="true"
              />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      <span className="sr-only">
        {data.length} data points. {series.map((item) => item.label).join(", ")}.
      </span>
    </div>
  );
}

function chartTooltip(format: ChartValueFormat, currencyCode = "USD") {
  return (
    <Tooltip
      formatter={(value) => formatValue(value, format, currencyCode)}
      contentStyle={{
        backgroundColor: "var(--popover)",
        borderColor: "var(--border)",
        borderRadius: "var(--radius-token-md)",
        color: "var(--popover-foreground)",
        boxShadow: "var(--shadow-sm)",
      }}
      labelStyle={{ color: "var(--muted-foreground)", fontSize: 12 }}
      itemStyle={{ color: "var(--popover-foreground)", fontSize: 12 }}
      cursor={{ stroke: "var(--border)" }}
    />
  );
}

export function LineChartWidget(props: CartesianChartProps) {
  return (
    <CartesianFrame {...props}>
      {({ animate }) => (
        <RechartsLineChart data={props.data} accessibilityLayer margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={props.xKey} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
          <YAxis tickLine={false} axisLine={false} width={40} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={(value) => formatValue(value, props.valueFormat ?? "number", props.currencyCode)} />
          {chartTooltip(props.valueFormat ?? "number", props.currencyCode)}
          {props.series.map((series, index) => (
            <Line
              key={series.key}
              type="monotone"
              dataKey={series.key}
              name={series.label}
              stroke={series.color ?? `var(--chart-${(index % 5) + 1})`}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={animate}
            />
          ))}
        </RechartsLineChart>
      )}
    </CartesianFrame>
  );
}

export function AreaChartWidget(props: CartesianChartProps) {
  const gradientId = useId();

  return (
    <CartesianFrame {...props}>
      {({ animate }) => (
        <RechartsAreaChart data={props.data} accessibilityLayer margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            {props.series.map((series, index) => (
              <linearGradient key={series.key} id={`${gradientId}-${index}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={series.color ?? `var(--chart-${(index % 5) + 1})`} stopOpacity={0.28} />
                <stop offset="95%" stopColor={series.color ?? `var(--chart-${(index % 5) + 1})`} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={props.xKey} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
          <YAxis tickLine={false} axisLine={false} width={40} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={(value) => formatValue(value, props.valueFormat ?? "number", props.currencyCode)} />
          {chartTooltip(props.valueFormat ?? "number", props.currencyCode)}
          {props.series.map((series, index) => (
            <Area
              key={series.key}
              type="monotone"
              dataKey={series.key}
              name={series.label}
              stroke={series.color ?? `var(--chart-${(index % 5) + 1})`}
              fill={`url(#${gradientId}-${index})`}
              strokeWidth={2}
              isAnimationActive={animate}
            />
          ))}
        </RechartsAreaChart>
      )}
    </CartesianFrame>
  );
}

interface BarChartProps extends CartesianChartProps {
  stacked?: boolean;
}

export function BarChartWidget({ stacked = false, ...props }: BarChartProps) {
  return (
    <CartesianFrame {...props}>
      {({ animate }) => (
        <RechartsBarChart data={props.data} accessibilityLayer margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={props.xKey} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
          <YAxis tickLine={false} axisLine={false} width={40} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={(value) => formatValue(value, props.valueFormat ?? "number", props.currencyCode)} />
          {chartTooltip(props.valueFormat ?? "number", props.currencyCode)}
          {props.series.map((series, index) => (
            <Bar
              key={series.key}
              dataKey={series.key}
              name={series.label}
              fill={series.color ?? `var(--chart-${(index % 5) + 1})`}
              radius={stacked ? [0, 0, 0, 0] : [4, 4, 0, 0]}
              stackId={stacked ? "stack" : undefined}
              isAnimationActive={animate}
            />
          ))}
        </RechartsBarChart>
      )}
    </CartesianFrame>
  );
}

export function StackedBarChartWidget(props: CartesianChartProps) {
  return <BarChartWidget {...props} stacked />;
}

export interface PieChartWidgetProps {
  data: Array<{ name: string; value: number }>;
  label: string;
  height?: number;
  donut?: boolean;
  currencyCode?: string;
  className?: string;
}

export function PieChartWidget({ data, label, height = 260, donut = false, className, currencyCode = "USD" }: PieChartWidgetProps) {
  const reducedMotion = useReducedMotion();
  if (data.length === 0) return <ChartEmpty />;
  const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

  return (
    <div role="img" aria-label={label} className={cn("w-full min-w-0", className)}>
      <ResponsiveContainer width="100%" height={height} minWidth={0}>
        <RechartsPieChart accessibilityLayer>
          <Tooltip
            formatter={(value) => formatValue(value, "number", currencyCode)}
            contentStyle={{ backgroundColor: "var(--popover)", borderColor: "var(--border)", borderRadius: "var(--radius-token-md)", color: "var(--popover-foreground)" }}
          />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={donut ? "58%" : 0}
            outerRadius="82%"
            paddingAngle={2}
            isAnimationActive={!reducedMotion}
          >
            {data.map((item, index) => (
              <Cell key={item.name} fill={colors[index % colors.length]} />
            ))}
          </Pie>
        </RechartsPieChart>
      </ResponsiveContainer>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-2" aria-label="Chart legend">
        {data.map((item, index) => (
          <li key={item.name} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} aria-hidden="true" />
            {item.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DonutChartWidget(props: Omit<PieChartWidgetProps, "donut">) {
  return <PieChartWidget {...props} donut />;
}

export function Sparkline({
  values,
  label,
  color = "var(--chart-1)",
  height = 36,
}: {
  values: number[];
  label: string;
  color?: string;
  height?: number;
}) {
  const reducedMotion = useReducedMotion();
  if (values.length < 2) return null;
  const data = values.map((value, index) => ({ index, value }));

  return (
    <div role="img" aria-label={label} className="h-9 w-full">
      <ResponsiveContainer width="100%" height={height} minWidth={0}>
        <RechartsLineChart data={data} accessibilityLayer>
          <Line dataKey="value" stroke={color} strokeWidth={2} dot={false} isAnimationActive={!reducedMotion} />
        </RechartsLineChart>
      </ResponsiveContainer>
    </div>
  );
}
