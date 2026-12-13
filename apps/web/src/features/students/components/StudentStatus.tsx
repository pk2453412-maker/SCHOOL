"use client";

import { Badge } from "@arclivo/ui";

const LIFECYCLE_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  PENDING_ADMISSION: "Pending Admission",
  ON_LEAVE: "On Leave",
  INACTIVE: "Inactive",
  WITHDRAWN: "Withdrawn",
  TRANSFERRED: "Transferred",
  GRADUATED: "Graduated",
  ARCHIVED: "Archived",
  PENDING_PLACEMENT: "Pending Placement",
  VERIFIED: "Verified",
  PENDING: "Pending Review",
  REJECTED: "Rejected",
  EXPIRED: "Expired",
  ISSUED: "Issued",
  APPROVED: "Approved",
  DRAFT: "Draft",
  CANCELLED: "Cancelled",
  REVOKED: "Revoked",
};

const TONE_CLASSES: Record<string, string> = {
  ACTIVE: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  VERIFIED: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  ISSUED: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  GRADUATED: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300",
  APPROVED: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300",
  PENDING_ADMISSION: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
  PENDING_PLACEMENT: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
  PENDING: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
  ON_LEAVE: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300",
  WITHDRAWN: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300",
  REJECTED: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300",
  REVOKED: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300",
  CANCELLED: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300",
};

export function StudentStatus({ status }: { status: string }) {
  const tone = TONE_CLASSES[status] ?? "border-border bg-muted text-muted-foreground";
  return (
    <Badge variant="outline" className={`font-medium ${tone}`}>
      {LIFECYCLE_LABELS[status] ?? status.replace(/_/g, " ")}
    </Badge>
  );
}
