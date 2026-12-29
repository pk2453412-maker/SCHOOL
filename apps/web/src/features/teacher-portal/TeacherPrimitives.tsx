"use client";

import {translatePortalText} from "@arclivo/portal-core";
import { useCallback, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ChevronRight, Clock3, Info, RefreshCw, Search } from "lucide-react";
import { usePortalLocale } from "@/features/self-service/PortalLocaleProvider";
import { TEACHER_HINDI_LABELS } from "./teacher-portal-config";

export function useTeacherT() {
  const { language, locale, setLanguage, t: baseT } = usePortalLocale();
  const t = useCallback(
    (label: string) => {
      if (language === "hi") {
        const translated = TEACHER_HINDI_LABELS[label] ?? baseT(label);
        return translated === label ? translatePortalText(language, label) : translated;
      }
      return label;
    },
    [language, baseT],
  );
  return { t, language, locale, setLanguage };
}

export function TeacherPageHeader({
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
        <h1 className="text-[24px] leading-tight font-semibold tracking-tight text-foreground sm:text-[26px]">
          {title}
        </h1>
        {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </header>
  );
}

export function TeacherSearchInput({
  label, placeholder, value, onChange, className,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const { t } = useTeacherT();
  return (
    <label className={`relative block min-w-0 ${className ?? ""}`}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        type="search"
        aria-label={t(label)}
        value={value}
        placeholder={t(placeholder)}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="min-h-11 w-full rounded-lg border border-input bg-card pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      />
    </label>
  );
}

export { TeacherMetric as TeacherMetricCard };

export function TeacherMetric({
  onClick,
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
  onClick?: () => void;
  meta?: string;
  href?: string;
  tone?: "default" | "accent" | "success" | "warning" | "error";
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  const { t } = useTeacherT();
  const toneClass =
    tone === "accent"
      ? "text-primary"
      : tone === "success"
        ? "text-[var(--success)]"
        : tone === "warning"
          ? "text-[var(--warning)]"
          : tone === "error"
            ? "text-[var(--destructive)]"
            : "text-foreground";

  const body = (
    <div className="flex h-full min-w-0 flex-col justify-between gap-2 p-3.5 sm:p-4">
      <span className="line-clamp-2 text-xs leading-tight font-medium text-muted-foreground">{label}</span>
      {loading ? (
        <div className="space-y-2 py-0.5" aria-busy="true">
          <div className="h-7 w-14 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
        </div>
      ) : error ? (
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{t("Unavailable")}</p>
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
          <span
            className={`tabular-nums truncate text-[26px] leading-none font-semibold tracking-tight sm:text-[28px] ${toneClass}`}
          >
            {value === null || value === undefined || value === "" ? "—" : value}
          </span>
          {meta ? <span className="truncate text-xs text-muted-foreground">{meta}</span> : null}
        </>
      )}
    </div>
  );

  if (onClick && !error) {
    return (
      <button
        type="button"
        data-slot="surface"
        disabled={loading}
        onClick={onClick}
        className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-card text-left transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {body}
      </button>
    );
  }

  if (href && !error) {
    return (
      <Link
        href={href}
        data-slot="surface"
        className="block min-w-0 overflow-hidden rounded-[10px] border border-border bg-card transition-colors hover:border-primary/40 hover:bg-[var(--teacher-surface-subtle)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {body}
      </Link>
    );
  }

  return (
    <div
      data-slot="surface"
      className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-card"
    >
      {body}
    </div>
  );
}

export type TeacherStatusTone = "neutral" | "accent" | "success" | "warning" | "error";

export function TeacherStatusIndicator({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: TeacherStatusTone;
}) {
  const styles: Record<TeacherStatusTone, string> = {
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

export function TeacherSection({
  title,
  actionLabel,
  actionHref,
  onAction,
  children,
}: {
  title: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground sm:text-[15px]">{title}</h2>
        {actionLabel && actionHref ? (
          <Link
            href={actionHref}
            className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {actionLabel}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {actionLabel}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function TeacherSectionCard({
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

export function TeacherTabs<T extends string>({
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

export function TeacherEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div
      data-slot="surface"
      className="flex flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-border bg-card px-5 py-8 text-center"
    >
      {icon ? (
        <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          {icon}
        </div>
      ) : null}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description ? <p className="max-w-md text-xs text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function TeacherLoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" role="status">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-[10px] border border-border bg-card" />
        ))}
      </div>
      <div className="space-y-2 rounded-[10px] border border-border bg-card p-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded bg-muted" />
        ))}
      </div>
    </div>
  );
}

export function TeacherErrorState({
  title,
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  const { t } = useTeacherT();
  return (
    <div
      role="alert"
      data-slot="surface"
      className="flex flex-col items-center justify-center gap-2 rounded-[10px] border border-[var(--destructive)]/30 bg-card px-5 py-8 text-center"
    >
      <AlertCircle className="size-6 text-[var(--destructive)]" aria-hidden="true" />
      <p className="text-sm font-semibold text-foreground">{title ?? t("Unable to load data")}</p>
      {message ? <p className="max-w-md text-xs text-muted-foreground">{message}</p> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {t("Retry")}
        </button>
      ) : null}
    </div>
  );
}
