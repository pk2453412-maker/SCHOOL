"use client";

import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Download,
  FileText,
  Info,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { translatePortalText } from "@arclivo/portal-core";
import { usePortalLocale } from "@/features/self-service/PortalLocaleProvider";
import { DEFAULT_STUDENT_CAPABILITIES, STUDENT_HINDI_LABELS } from "./student-portal-config";

export const StudentAccessContext = createContext(DEFAULT_STUDENT_CAPABILITIES);
export function useStudentAccess() {
  return useContext(StudentAccessContext);
}

export function useStudentT() {
  const { language, locale, setLanguage, t: baseT } = usePortalLocale();
  const t = (label: string) => {
    if (language === "hi") {
      const translated = STUDENT_HINDI_LABELS[label] ?? baseT(label);
      return translated === label ? translatePortalText(language, label) : translated;
    }
    return label;
  };
  return { t, language, locale, setLanguage };
}

export function StudentPageHeader({
  title,
  subtitle,
  action,
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <p className="text-xs font-medium text-muted-foreground">{eyebrow}</p>
        ) : null}
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-foreground sm:text-[28px]">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </header>
  );
}

export function StudentMetric({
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
  const { t } = useStudentT();
  const valueTone =
    tone === "success"
      ? "text-[var(--success)]"
      : tone === "warning"
        ? "text-[var(--warning)]"
        : tone === "error"
          ? "text-[var(--destructive)]"
          : "text-foreground";

  const content = (
    <div className="flex h-full min-w-0 flex-col justify-between gap-2 p-3.5 sm:p-4">
      <span className="truncate text-xs font-medium text-muted-foreground">{label}</span>
      {loading ? (
        <div className="space-y-2 py-0.5" aria-busy="true">
          <div className="h-7 w-16 animate-pulse rounded bg-muted" />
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
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none"
            >
              <RefreshCw className="size-3" aria-hidden="true" />
              {t("Retry")}
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <span
            className={`tabular-nums text-[28px] leading-none font-semibold tracking-tight ${valueTone}`}
          >
            {value === null || value === undefined || value === "" ? "—" : value}
          </span>
          {meta ? (
            <span className="truncate text-xs text-muted-foreground">{meta}</span>
          ) : null}
        </>
      )}
    </div>
  );

  if (href && !error) {
    return (
      <Link
        href={href}
        data-slot="surface"
        className="group block rounded-[10px] border border-border bg-card transition-colors hover:border-primary/40 hover:bg-[var(--student-surface-subtle)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {content}
      </Link>
    );
  }

  return (
    <div data-slot="surface" className="rounded-[10px] border border-border bg-card">
      {content}
    </div>
  );
}

export type StatusTone = "neutral" | "accent" | "success" | "warning" | "error";

export function StatusIndicator({
  label,
  tone = "neutral",
  showIcon = true,
}: {
  label: string;
  tone?: StatusTone;
  showIcon?: boolean;
}) {
  const styles: Record<StatusTone, string> = {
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
      {showIcon ? <Icon className="size-3 shrink-0" aria-hidden="true" /> : null}
      <span>{label}</span>
    </span>
  );
}

export function StudentSection({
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
        ) : actionHref && actionLabel ? (
          <Link
            href={actionHref}
            className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none rounded-sm"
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

export function StudentSearchInput({
  value,
  onChange,
  placeholder = "Search...",
  label,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-9 w-full rounded-md border border-input bg-background pr-8 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function StudentTabs<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: ReadonlyArray<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 overflow-x-auto border-b border-border"
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={`relative inline-flex min-h-10 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset ${
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>{item.label}</span>
            {item.count !== undefined ? (
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[11px] leading-none font-medium ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function StudentSkeleton({ rows = 4 }: { rows?: number }) {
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

export function StudentEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-1.5 py-4 text-left">
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function StudentErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useStudentT();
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

export function DocumentRow({
  title,
  meta,
  statusLabel,
  statusTone = "neutral",
  href,
  downloadLabel = "Download",
  onClick,
}: {
  title: string;
  meta: string;
  statusLabel?: string;
  statusTone?: StatusTone;
  href?: string;
  downloadLabel?: string;
  onClick?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-[var(--student-surface-subtle)] text-muted-foreground">
          <FileText className="size-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{title}</p>
          <p className="truncate text-xs text-muted-foreground">{meta}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {statusLabel ? <StatusIndicator label={statusLabel} tone={statusTone} /> : null}
        {href ? (
          <a
            href={href}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Download className="size-3.5" aria-hidden="true" />
            {downloadLabel}
          </a>
        ) : onClick ? (
          <button
            type="button"
            onClick={onClick}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {downloadLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
