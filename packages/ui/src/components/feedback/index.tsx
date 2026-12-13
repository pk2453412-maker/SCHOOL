"use client";

import { AlertCircle, CheckCircle2, Info, LoaderCircle, RefreshCw, Wrench } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "../../lib/cn";
import { Button } from "../button";
import { Card } from "../card";

export function Spinner({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-2 text-sm text-muted-foreground", className)}>
      <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />
      <span>{label}</span>
    </span>
  );
}

export function LoadingIndicator(props: { label?: string; className?: string }) {
  return <Spinner {...props} />;
}

export function LoadingState({ label = "Loading content" }: { label?: string }) {
  return (
    <div className="grid min-h-40 place-items-center" role="status">
      <Spinner label={label} />
    </div>
  );
}

export function EmptyState({
  title,
  description = "There is nothing to show here yet.",
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-dashed border-border bg-card px-6 py-10 text-center">
      {icon && <div className="mx-auto mb-3 grid size-10 place-items-center text-muted-foreground">{icon}</div>}
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </section>
  );
}

export type AlertVariant = "info" | "success" | "warning" | "destructive";
type LegacyAlertVariant = AlertVariant | "error" | "danger";

const alertStyles: Record<AlertVariant, string> = {
  info: "border-info/30 bg-info/5 text-info",
  success: "border-success/30 bg-success/5 text-success",
  warning: "border-warning/30 bg-warning/5 text-warning",
  destructive: "border-destructive/30 bg-destructive/5 text-destructive",
};

const alertIcons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertCircle,
  destructive: AlertCircle,
};

export function InlineAlert({
  variant = "info",
  title,
  children,
  message,
  description,
  className,
}: {
  variant?: LegacyAlertVariant;
  title?: string;
  children?: ReactNode;
  message?: ReactNode;
  description?: ReactNode;
  className?: string;
}) {
  const normalizedVariant: AlertVariant = variant === "error" || variant === "danger" ? "destructive" : variant;
  const Icon = alertIcons[normalizedVariant];
  const content = children ?? message ?? description;

  return (
    <div
      role={normalizedVariant === "destructive" ? "alert" : "status"}
      aria-live={normalizedVariant === "destructive" ? "assertive" : "polite"}
      className={cn("flex gap-3 rounded-md border p-3 text-sm", alertStyles[normalizedVariant], className)}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>
        {title && <p className="font-medium">{title}</p>}
        {content != null ? <div className="mt-0.5 text-foreground/80">{content}</div> : null}
      </div>
    </div>
  );
}

export function ErrorState({
  title = "We couldn’t load this content",
  description = "Try again in a moment. If the problem continues, contact your administrator.",
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <EmptyState
      icon={<AlertCircle aria-hidden="true" />}
      title={title}
      description={description}
      action={
        onRetry ? (
          <Button variant="outline" leadingIcon={<RefreshCw aria-hidden="true" size={15} />} onClick={onRetry}>
            Try again
          </Button>
        ) : undefined
      }
    />
  );
}

export function RetryState({ onRetry, children }: { onRetry: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">{children}</p>
      <Button variant="outline" size="sm" leadingIcon={<RefreshCw aria-hidden="true" size={14} />} onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

export function NotFoundState() {
  return <EmptyState title="Nothing here yet" description="The requested page or record could not be found." />;
}

export function AccessDeniedState() {
  return (
    <EmptyState
      icon={<AlertCircle aria-hidden="true" />}
      title="Access restricted"
      description="You do not have access to this resource. Contact your administrator if you believe this is incorrect."
    />
  );
}

export function MaintenanceState({ message }: { message: string }) {
  return <EmptyState icon={<Wrench aria-hidden="true" />} title="Temporarily unavailable" description={message} />;
}

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-muted", className)} style={style} />;
}

export function PageSkeleton() {
  return (
    <div aria-label="Loading page" className="space-y-6">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-80 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-28" />)}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

export function TableSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div aria-label="Loading table" className="space-y-3">
      <Skeleton className="h-10 w-full" />
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex gap-3">
          {Array.from({ length: columns }, (_, column) => (
            <Skeleton key={column} className="h-9 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div aria-label="Loading dashboard" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <Card key={index} className="space-y-3 p-5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-36" />
        </Card>
      ))}
      <Skeleton className="h-72 md:col-span-2 xl:col-span-4" />
    </div>
  );
}
