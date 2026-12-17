"use client";

import Link from "next/link";
import { Badge, Button, ErrorState, InlineAlert, type BadgeVariant } from "@arclivo/ui";
import { AlertCircle, CheckCircle2, Clock, PauseCircle, XCircle } from "lucide-react";

export class SalesClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "SalesClientError";
  }
}

export async function salesApiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const json = (await res.json().catch(() => null)) as {
    data?: T;
    error?: { code?: string; message?: string };
  } | null;

  if (!res.ok) {
    throw new SalesClientError(
      json?.error?.message ??
        (res.status === 401
          ? "Your session has expired. Please sign in again."
          : res.status === 403
            ? "You are not authorized to perform or view this sales operation."
            : "Request failed. Please try again."),
      res.status,
      json?.error?.code,
    );
  }

  return json?.data as T;
}

export function formatSalesDate(value: string | Date | null | undefined): string {
  if (!value) return "Not scheduled";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(d);
}

export function formatSalesDateTime(value: string | Date | null | undefined): string {
  if (!value) return "Not scheduled";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(d);
}

export function toDateTimeLocalValue(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatEnumLabel(value: string): string {
  return value.replaceAll("_", " ");
}

export function SalesStatusBadge({ status }: { status: string }) {
  let variant: BadgeVariant = "secondary";
  let Icon = Clock;

  if (["WON", "COMPLETED", "CONFIRMED", "IMPLEMENTATION_COMPLETED"].includes(status)) {
    variant = "success";
    Icon = CheckCircle2;
  } else if (["LOST", "CANCELLED", "OVERDUE", "URGENT"].includes(status)) {
    variant = "destructive";
    Icon = XCircle;
  } else if (
    [
      "DEMO_REQUESTED",
      "PENDING_CONFIRMATION",
      "REQUESTED",
      "PROPOSAL_SENT",
      "NEGOTIATION",
      "ADMINISTRATIVE_REVIEW",
      "PROVISIONING_PENDING",
      "HIGH",
    ].includes(status)
  ) {
    variant = "warning";
    Icon = AlertCircle;
  } else if (["ON_HOLD"].includes(status)) {
    variant = "outline";
    Icon = PauseCircle;
  } else if (["QUALIFIED", "DEMO_SCHEDULED", "DEMO_COMPLETED", "SCHOOL_INFO_COLLECTED"].includes(status)) {
    variant = "default";
    Icon = CheckCircle2;
  }

  return (
    <Badge variant={variant} className="inline-flex items-center gap-1 whitespace-nowrap">
      <Icon aria-hidden="true" className="size-3 shrink-0" />
      <span>{formatEnumLabel(status)}</span>
    </Badge>
  );
}

export function SalesErrorBanner({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const err =
    error instanceof SalesClientError
      ? error
      : new SalesClientError(
          error instanceof Error ? error.message : "Unable to load sales workspace data.",
          500,
        );

  if (err.status === 401) {
    return (
      <InlineAlert variant="warning">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{err.message}</span>
          <Button asChild size="sm" variant="outline">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </InlineAlert>
    );
  }

  return <ErrorState title="Unable to complete request" description={err.message} onRetry={onRetry} />;
}

export const PRODUCT_INTEREST_OPTIONS = [
  { value: "school-erp", label: "School ERP" },
  { value: "website-builder", label: "Website Builder" },
  { value: "mobile-apps", label: "Mobile Apps" },
  { value: "attendance", label: "Attendance" },
  { value: "finance", label: "Fees & Finance" },
  { value: "lms", label: "LMS" },
  { value: "complete-platform", label: "Complete Platform" },
  { value: "other", label: "Other" },
] as const;

export const ALLOWED_LEAD_TRANSITIONS: Record<string, readonly string[]> = {
  NEW: ["ASSIGNED", "CONTACTED", "QUALIFIED", "DEMO_REQUESTED", "ON_HOLD", "LOST"],
  ASSIGNED: ["CONTACTED", "QUALIFIED", "DEMO_REQUESTED", "DEMO_SCHEDULED", "ON_HOLD", "LOST"],
  CONTACTED: ["QUALIFIED", "DEMO_REQUESTED", "DEMO_SCHEDULED", "PROPOSAL_SENT", "ON_HOLD", "LOST"],
  QUALIFIED: ["DEMO_REQUESTED", "DEMO_SCHEDULED", "PROPOSAL_SENT", "NEGOTIATION", "ON_HOLD", "LOST"],
  DEMO_REQUESTED: ["ASSIGNED", "DEMO_SCHEDULED", "CONTACTED", "ON_HOLD", "LOST"],
  DEMO_SCHEDULED: ["DEMO_COMPLETED", "CONTACTED", "ON_HOLD", "LOST"],
  DEMO_COMPLETED: ["PROPOSAL_SENT", "NEGOTIATION", "WON", "LOST", "ON_HOLD"],
  PROPOSAL_SENT: ["NEGOTIATION", "WON", "LOST", "ON_HOLD"],
  NEGOTIATION: ["WON", "LOST", "ON_HOLD"],
  WON: [],
  LOST: ["CONTACTED", "QUALIFIED"],
  ON_HOLD: ["ASSIGNED", "CONTACTED", "QUALIFIED", "DEMO_REQUESTED", "LOST"],
};

export const ALLOWED_PROSPECT_TRANSITIONS: Record<string, readonly string[]> = {
  QUALIFIED: ["DEMO_SCHEDULED", "DEMO_COMPLETED", "PROPOSAL_SENT", "NEGOTIATION", "ON_HOLD", "LOST"],
  DEMO_SCHEDULED: ["DEMO_COMPLETED", "PROPOSAL_SENT", "NEGOTIATION", "ON_HOLD", "LOST"],
  DEMO_COMPLETED: ["PROPOSAL_SENT", "NEGOTIATION", "WON", "ON_HOLD", "LOST"],
  PROPOSAL_SENT: ["NEGOTIATION", "WON", "ON_HOLD", "LOST"],
  NEGOTIATION: ["WON", "PROPOSAL_SENT", "ON_HOLD", "LOST"],
  WON: [],
  LOST: ["QUALIFIED"],
  ON_HOLD: ["QUALIFIED", "DEMO_SCHEDULED", "PROPOSAL_SENT", "NEGOTIATION", "LOST"],
};

export const ALLOWED_DEMO_TRANSITIONS: Record<string, readonly string[]> = {
  REQUESTED: ["PENDING_CONFIRMATION", "CONFIRMED", "RESCHEDULED", "CANCELLED"],
  PENDING_CONFIRMATION: ["CONFIRMED", "RESCHEDULED", "CANCELLED"],
  CONFIRMED: ["COMPLETED", "RESCHEDULED", "CANCELLED"],
  RESCHEDULED: ["CONFIRMED", "COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: ["PENDING_CONFIRMATION", "RESCHEDULED"],
};
