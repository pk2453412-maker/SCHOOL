"use client";

import { Avatar, AvatarFallback, AvatarImage, Badge } from "@arclivo/ui";

const STATUS_BADGE_MAP: Record<string, { label: string; className: string }> = {
  ACTIVE: { label: "Active", className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300" },
  ONBOARDING: { label: "Onboarding", className: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300" },
  ON_LEAVE: { label: "On leave", className: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300" },
  SUSPENDED: { label: "Suspended", className: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300" },
  RESIGNED: { label: "Resigned", className: "border-slate-200 bg-slate-100 text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
  TERMINATED: { label: "Terminated", className: "border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300" },
  RETIRED: { label: "Retired", className: "border-slate-200 bg-slate-100 text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
  CONTRACT_ENDED: { label: "Contract ended", className: "border-slate-200 bg-slate-100 text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
  ARCHIVED: { label: "Archived", className: "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400" },
  DRAFT: { label: "Draft", className: "border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400" },
};

export function EmployeeStatus({ status }: { status: string }) {
  const cfg = STATUS_BADGE_MAP[status] ?? { label: status, className: "border-border bg-muted text-muted-foreground" };
  return (
    <Badge variant="outline" className={`text-[11px] font-medium ${cfg.className}`}>
      {cfg.label}
    </Badge>
  );
}

export function EmployeeAvatar({
  displayName,
  photoUrl,
  size = "sm",
}: {
  displayName: string;
  photoUrl?: string | null;
  size?: "sm" | "lg";
}) {
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  const dim = size === "lg" ? "size-14 text-base" : "size-8 text-xs";

  return (
    <Avatar className={`${dim} border border-border bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200`}>
      {photoUrl ? <AvatarImage src={photoUrl} alt={displayName} /> : null}
      <AvatarFallback className="font-semibold">{initials || "EM"}</AvatarFallback>
    </Avatar>
  );
}
