export function formatLmsDate(iso: string | Date | null | undefined): string {
  if (!iso) return "Not scheduled";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "Invalid date";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${Math.max(0.1, mb).toFixed(1)} MB`;
}

export function lmsStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "PUBLISHED":
    case "GRADED":
    case "COMPLETED":
    case "APPROVED":
    case "SUBMITTED":
      return "default";
    case "PENDING_REVIEW":
    case "UNDER_REVIEW":
    case "SUBMITTED_LATE":
    case "IN_PROGRESS":
    case "RESUBMITTED":
    case "SCHEDULED":
      return "secondary";
    case "RETURNED":
    case "CHANGES_REQUESTED":
    case "TIME_EXPIRED":
    case "CANCELLED":
    case "HIDDEN":
    case "REMOVED":
      return "destructive";
    default:
      return "outline";
  }
}

export function formatCountdownMmSs(remainingSeconds: number): string {
  const safe = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
