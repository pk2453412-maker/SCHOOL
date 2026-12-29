"use client";

import {circulationHindi,collectionHindi,operationsHindi} from "@arclivo/portal-core";
import type { ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ChevronRight, Clock3, Info, RefreshCw } from "lucide-react";
import { usePortalLocale } from "@/features/self-service/PortalLocaleProvider";
import { LIBRARIAN_HINDI_LABELS } from "./librarian-portal-config";

export function useLibraryT() {
  const { language, locale, setLanguage, t: baseT } = usePortalLocale();
  const t = (label: string) => {
    if (language === "hi") {
      return LIBRARIAN_HINDI_LABELS[label] ?? circulationHindi[label] ?? collectionHindi[label] ?? operationsHindi[label] ?? baseT(label);
    }
    return label;
  };
  return { t, language, locale, setLanguage };
}

export function LibraryPageHeader({
  title,
  subtitle,
  eyebrow,
  action,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        {eyebrow ? <p className="text-xs font-medium text-muted-foreground">{eyebrow}</p> : null}
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-foreground sm:text-[28px]">
          {title}
        </h1>
        {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </header>
  );
}

export function LibraryMetric({
  label,
  value,
  meta,
  href,
  tone = "default",
  loading = false,
  error = false,
  onRetry,
}: {
  label: string;
  value: string | number | null | undefined;
  meta?: string;
  href?: string;
  tone?: "default" | "success" | "warning" | "error";
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  const { t } = useLibraryT();
  const toneClass =
    tone === "success"
      ? "text-[var(--success)]"
      : tone === "warning"
        ? "text-[var(--warning)]"
        : tone === "error"
          ? "text-[var(--destructive)]"
          : "text-foreground";

  const body = (
    <div className="flex h-full min-w-0 flex-col justify-between gap-2 p-3.5 sm:p-4">
      <span className="truncate text-xs font-medium text-muted-foreground">{label}</span>
      {loading ? (
        <div className="space-y-2 py-0.5" aria-busy="true">
          <div className="h-7 w-14 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
        </div>
      ) : error ? (
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">Unavailable</p>
          {onRetry ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRetry();
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <RefreshCw className="size-3" aria-hidden="true" />
              {t("Retry")}
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <span className={`tabular-nums truncate text-[26px] leading-none font-semibold tracking-tight sm:text-[28px] ${toneClass}`}>
            {value === null || value === undefined || value === "" ? "—" : value}
          </span>
          {meta ? <span className="truncate text-xs text-muted-foreground">{meta}</span> : null}
        </>
      )}
    </div>
  );

  if (href && !error) {
    return (
      <Link
        href={href}
        data-slot="surface"
        className="block min-w-0 overflow-hidden rounded-[10px] border border-border bg-card transition-colors hover:border-primary/40 hover:bg-[var(--library-surface-subtle)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {body}
      </Link>
    );
  }

  return (
    <div data-slot="surface" className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-card">
      {body}
    </div>
  );
}

export type LibraryStatusTone = "neutral" | "accent" | "success" | "warning" | "error";

export function LibraryStatusIndicator({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: LibraryStatusTone;
}) {
  const styles: Record<LibraryStatusTone, string> = {
    neutral: "text-muted-foreground bg-muted/70 border-border",
    accent: "text-[var(--primary)] bg-[var(--accent)] border-primary/20",
    success: "text-[var(--success)] bg-[var(--success)]/10 border-[var(--success)]/25",
    warning: "text-[var(--warning)] bg-[var(--warning)]/10 border-[var(--warning)]/25",
    error: "text-[var(--destructive)] bg-[var(--destructive)]/10 border-[var(--destructive)]/25",
  };
  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "warning"
        ? Clock3
        : tone === "error"
          ? AlertCircle
          : Info;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${styles[tone]}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function LibrarySection({
  title,
  meta,
  actionLabel,
  actionHref,
  onAction,
  action,
  children,
  className = "",
}: {
  title: string;
  meta?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      data-slot="surface"
      className={`min-w-0 overflow-hidden rounded-[10px] border border-border bg-card ${className}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 className="truncate text-[17px] leading-snug font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          {meta ? <p className="truncate text-xs text-muted-foreground">{meta}</p> : null}
        </div>
        {action ? (
          <div className="shrink-0">{action}</div>
        ) : onAction && actionLabel ? (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex min-h-9 shrink-0 items-center gap-0.5 rounded-sm px-2 text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {actionLabel}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </button>
        ) : actionHref && actionLabel ? (
          <Link
            href={actionHref}
            className="inline-flex shrink-0 items-center gap-0.5 rounded-sm text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {actionLabel}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function LibrarySkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-1">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-4 w-2/5 animate-pulse rounded bg-muted" />
            <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-5 w-16 animate-pulse rounded-full bg-muted" />
        </div>
      ))}
    </div>
  );
}

export function LibraryEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-1.5 py-3 text-left">
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function LibraryErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useLibraryT();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--destructive)]/25 bg-[var(--destructive)]/5 px-3.5 py-3 text-sm"
    >
      <div className="flex min-w-0 items-center gap-2 text-[var(--destructive)]">
        <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
        <span className="text-xs font-medium text-foreground sm:text-sm">{message}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {t("Retry")}
        </button>
      ) : null}
    </div>
  );
}
