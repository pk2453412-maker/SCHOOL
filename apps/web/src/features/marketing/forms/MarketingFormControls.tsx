"use client";

import type { ReactNode } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@arclivo/ui";

export function MarketingFieldGroup({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="flex items-center justify-between gap-2 text-xs font-semibold text-[#081B38]"
      >
        <span>
          {label}
          {required ? <span className="ml-0.5 text-[#1746D1]">*</span> : null}
        </span>
        {hint ? <span className="font-normal text-[#475467]">{hint}</span> : null}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-[#B91C1C]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export const marketingInputClassName =
  "h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-sm text-[#081B38] placeholder:text-[#64748B] transition-colors focus:border-[#1746D1] focus:outline-none focus:ring-2 focus:ring-[#1746D1]/15";

export const marketingTextareaClassName =
  "w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-3.5 text-sm text-[#081B38] placeholder:text-[#64748B] transition-colors focus:border-[#1746D1] focus:outline-none focus:ring-2 focus:ring-[#1746D1]/15";

export function MarketingFormErrorBanner({
  message,
  onRetry,
}: {
  message: string | null;
  onRetry?: () => void;
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-xs text-[#7F1D1D] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
        <span className="leading-relaxed font-medium">{message}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="w-fit shrink-0 cursor-pointer rounded-lg border border-[#B91C1C]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#7F1D1D] hover:bg-[#FEE2E2]"
        >
          Try Again
        </button>
      ) : null}
    </div>
  );
}

export function MarketingSubmitButton({
  submitting,
  label,
  submittingLabel = "Submitting Request...",
  className,
}: {
  submitting: boolean;
  label: string;
  submittingLabel?: string;
  className?: string;
}) {
  return (
    <button
      type="submit"
      disabled={submitting}
      className={cn(
        "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1746D1] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1238A8] disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer",
        className,
      )}
    >
      {submitting ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>{submittingLabel}</span>
        </>
      ) : (
        <>
          <span>{label}</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </>
      )}
    </button>
  );
}

export function MarketingSuccessReceiptCard({
  eyebrow,
  title,
  referenceCode,
  summaryText,
  nextSteps,
  actions,
}: {
  eyebrow: string;
  title: string;
  referenceCode?: string | null;
  summaryText: string;
  nextSteps: readonly string[];
  actions: ReactNode;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-[#86EFAC] bg-[#FFFFFF] p-7 sm:p-10 shadow-sm space-y-6"
    >
      <div className="space-y-3 border-b border-[#E4E7EC] pb-5">
        <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[#065F46]">
          <CheckCircle2 className="size-5 text-[#10B981]" aria-hidden="true" />
          <span>{eyebrow}</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#081B38]">
          {title}
        </h2>
        <p className="text-sm leading-relaxed text-[#475467]">{summaryText}</p>
      </div>

      {referenceCode ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#475467]">Recorded Reference Code</span>
          <span className="font-mono text-sm font-bold text-[#1746D1]">{referenceCode}</span>
        </div>
      ) : null}

      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#081B38]">
          What Happens Next
        </p>
        <ul className="space-y-2">
          {nextSteps.map((step) => (
            <li key={step} className="flex items-start gap-2.5 text-sm text-[#475467]">
              <span className="mt-1.5 size-1.5 rounded-full bg-[#1746D1] shrink-0" aria-hidden="true" />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-[#E4E7EC] pt-5">
        {actions}
      </div>
    </div>
  );
}
