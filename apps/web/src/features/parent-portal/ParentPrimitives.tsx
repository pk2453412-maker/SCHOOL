"use client";

import { useCallback, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ChevronRight, Clock3, Info, RefreshCw } from "lucide-react";
import { usePortalLocale } from "@/features/self-service/PortalLocaleProvider";
import { PARENT_HINDI_LABELS } from "./parent-portal-config";

export function useParentT() {
  const { language, locale, setLanguage, t: baseT } = usePortalLocale();
  const t = useCallback(
    (label: string) => {
      if (language === "hi") {
        return PARENT_HINDI_LABELS[label] ?? baseT(label);
      }
      return label;
    },
    [language, baseT],
  );
  return { t, language, locale, setLanguage };
}

export function ParentPageHeader({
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
  const { t } = useParentT();
  return (
    <header className="border-border flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        {eyebrow ? <p className="text-muted-foreground text-xs font-medium">{eyebrow}</p> : null}
        <h1 className="text-foreground text-[26px] leading-tight font-semibold tracking-tight sm:text-[28px]">
          {t(title)}
        </h1>
        {subtitle ? <p className="text-muted-foreground text-sm">{t(subtitle)}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </header>
  );
}

export function ParentMetric({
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
  tone?: "default" | "neutral" | "success" | "warning" | "error";
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  const { t } = useParentT();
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
      <span className="text-muted-foreground truncate text-xs font-medium">{t(label)}</span>
      {loading ? (
        <div className="space-y-2 py-0.5" aria-busy="true">
          <div className="bg-muted h-7 w-16 animate-pulse rounded" />
          <div className="bg-muted h-3.5 w-24 animate-pulse rounded" />
        </div>
      ) : error ? (
        <div className="space-y-1">
          <p className="text-muted-foreground text-sm font-medium">{t("Unavailable")}</p>
          {onRetry ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRetry();
              }}
              className="text-primary inline-flex items-center gap-1 text-xs font-medium hover:underline"
            >
              <RefreshCw className="size-3" aria-hidden="true" />
              {t("Retry")}
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <span
            className={`truncate text-[26px] leading-none font-semibold tracking-tight tabular-nums sm:text-[28px] ${toneClass}`}
          >
            {value === null || value === undefined || value === "" ? "—" : value}
          </span>
          {meta ? <span className="text-muted-foreground truncate text-xs">{meta}</span> : null}
        </>
      )}
    </div>
  );

  if (href && !error) {
    return (
      <Link
        href={href}
        data-slot="surface"
        className="border-border bg-card hover:border-primary/40 focus-visible:ring-ring block min-w-0 overflow-hidden rounded-[10px] border transition-colors hover:bg-[var(--parent-surface-subtle)] focus-visible:ring-2 focus-visible:outline-none"
      >
        {body}
      </Link>
    );
  }

  return (
    <div
      data-slot="surface"
      className="border-border bg-card min-w-0 overflow-hidden rounded-[10px] border"
    >
      {body}
    </div>
  );
}

export type ParentStatusTone = "neutral" | "accent" | "success" | "warning" | "error";

export function ParentStatusIndicator({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: ParentStatusTone;
}) {
  const { t } = useParentT();
  const styles: Record<ParentStatusTone, string> = {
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
      <span>{t(label)}</span>
    </span>
  );
}

export function ParentSection({
  title,
  meta,
  actionLabel,
  actionHref,
  action,
  children,
  className = "",
}: {
  title: string;
  meta?: string;
  actionLabel?: string;
  actionHref?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const { t } = useParentT();
  return (
    <section
      data-slot="surface"
      className={`border-border bg-card min-w-0 overflow-hidden rounded-[10px] border ${className}`}
    >
      <div className="border-border flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-foreground text-[17px] leading-snug font-semibold tracking-tight">
            {t(title)}
          </h2>
          {meta ? <p className="text-muted-foreground truncate text-xs">{meta}</p> : null}
        </div>
        {action ? (
          <div className="shrink-0">{action}</div>
        ) : actionHref && actionLabel ? (
          <Link
            href={actionHref}
            className="text-primary focus-visible:ring-ring inline-flex shrink-0 items-center gap-0.5 rounded-sm text-xs font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            {t(actionLabel)}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function ParentSkeleton({ rows = 4 }: { rows?: number }) {
  const { t } = useParentT();
  return (
    <div className="space-y-3" role="status" aria-busy="true" aria-label={t("Loading")}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-1">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="bg-muted h-4 w-2/5 animate-pulse rounded" />
            <div className="bg-muted h-3 w-3/5 animate-pulse rounded" />
          </div>
          <div className="bg-muted h-5 w-16 animate-pulse rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function ParentEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const { t } = useParentT();
  return (
    <div className="flex flex-col items-start gap-1.5 py-3 text-left">
      <p className="text-foreground text-sm font-medium">{t(title)}</p>
      {description ? <p className="text-muted-foreground text-xs">{t(description)}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ParentErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useParentT();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--destructive)]/25 bg-[var(--destructive)]/5 px-3.5 py-3 text-sm"
    >
      <div className="flex min-w-0 items-center gap-2 text-[var(--destructive)]">
        <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
        <span className="text-foreground text-xs font-medium sm:text-sm">{t(message)}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="border-border bg-card text-foreground hover:bg-muted focus-visible:ring-ring inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {t("Retry")}
        </button>
      ) : null}
    </div>
  );
}
