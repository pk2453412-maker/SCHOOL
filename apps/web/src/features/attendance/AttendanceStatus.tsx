"use client";

import { Badge } from "@arclivo/ui";
import { AlertTriangle, CheckCircle2, Clock, FileCheck, HelpCircle, MinusCircle, XCircle } from "lucide-react";

const STATUS_META: Record<string, { label: string; symbol: string; tone: string }> = {
  NOT_MARKED: { label: "Not Marked", symbol: "--", tone: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700" },
  PRESENT: { label: "Present", symbol: "P", tone: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800" },
  ABSENT: { label: "Absent", symbol: "A", tone: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800" },
  LATE: { label: "Late", symbol: "L", tone: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800" },
  HALF_DAY: { label: "Half Day", symbol: "H", tone: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800" },
  APPROVED_LEAVE: { label: "Approved Leave", symbol: "LV", tone: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800" },
  PAID_LEAVE: { label: "Paid Leave", symbol: "PL", tone: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800" },
  UNPAID_LEAVE: { label: "Unpaid Leave", symbol: "UL", tone: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800" },
  EXCUSED_ABSENCE: { label: "Excused Absence", symbol: "EX", tone: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800" },
  NOT_REQUIRED: { label: "Holiday / N.R.", symbol: "NR", tone: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700" },
  HOLIDAY: { label: "Holiday", symbol: "HD", tone: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700" },
  WEEKLY_OFF: { label: "Weekly Off", symbol: "WO", tone: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700" },
  ON_DUTY: { label: "On Duty", symbol: "OD", tone: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800" },
  INCOMPLETE_CHECK_OUT: { label: "Incomplete Check-out", symbol: "INC", tone: "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800" },
  DRAFT: { label: "Draft", symbol: "DR", tone: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-zinc-800 dark:text-zinc-300" },
  SUBMITTED: { label: "Submitted", symbol: "SB", tone: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300" },
  FINALIZED: { label: "Finalized", symbol: "FN", tone: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300" },
  LOCKED: { label: "Locked", symbol: "LK", tone: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300" },
  PENDING_APPROVAL: { label: "Pending Approval", symbol: "PA", tone: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300" },
  APPROVED: { label: "Approved", symbol: "AP", tone: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300" },
  REJECTED: { label: "Rejected", symbol: "RJ", tone: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300" },
  CANCELLED: { label: "Cancelled", symbol: "CN", tone: "bg-slate-100 text-slate-600 border-slate-300 dark:bg-zinc-800 dark:text-zinc-400" },
};

export function AttendanceStatus({ status }: { status: string }) {
  const meta = STATUS_META[status] ?? {
    label: status.replace(/_/g, " "),
    symbol: "--",
    tone: "bg-slate-100 text-slate-700 border-slate-200",
  };

  const Icon =
    status === "PRESENT" || status === "APPROVED" || status === "FINALIZED"
      ? CheckCircle2
      : status === "ABSENT" || status === "REJECTED"
        ? XCircle
        : status === "LATE" || status === "INCOMPLETE_CHECK_OUT" || status === "PENDING_APPROVAL"
          ? AlertTriangle
          : status === "APPROVED_LEAVE" || status === "PAID_LEAVE" || status === "SUBMITTED"
            ? FileCheck
            : status === "NOT_MARKED"
              ? HelpCircle
              : status === "HALF_DAY" || status === "ON_DUTY"
                ? Clock
                : MinusCircle;

  return (
    <Badge
      variant="outline"
      className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] font-medium ${meta.tone}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span className="font-mono text-[10px]">[{meta.symbol}]</span>
      <span>{meta.label}</span>
    </Badge>
  );
}
