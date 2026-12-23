import type { QueryClient } from "@tanstack/react-query";
import type { MobileBootstrapPayload } from "@arclivo/api-client";

export interface ReceptionHostRow {
  id: string;
  displayName: string;
  isTeacher?: boolean;
  department?: string | null;
  designation?: string | null;
}

export interface FrontOfficeVisitorRow {
  id: string;
  visitorName: string;
  organization?: string | null;
  hostEmployeeId?: string | null;
  hostName?: string | null;
  purpose: string;
  visitorCount: number;
  status: string;
  passToken?: string;
  passExpiresAt: string;
  checkedInAt: string;
  checkedOutAt?: string | null;
  branchId?: string | null;
}

export interface ReceptionAppointmentRow {
  id: string;
  visitorName: string;
  contactPhone?: string | null;
  hostEmployeeId?: string | null;
  hostName?: string | null;
  purpose: string;
  scheduledAt: string;
  status: string;
  branchId?: string | null;
}

export interface PickupReleaseRow {
  id: string;
  studentId: string;
  studentName?: string | null;
  admissionNumber?: string | null;
  className?: string | null;
  sectionName?: string | null;
  guardianId: string;
  guardianName?: string | null;
  relationshipType?: string | null;
  authorizationValid?: boolean;
  pickupPersonName: string;
  reason: string;
  status: string;
  guardianConsentAt: string;
  identityVerifiedAt?: string | null;
  releasedAt?: string | null;
  canReleaseByCurrentUser?: boolean;
  createdAt: string;
}

export interface LostFoundRow {
  id: string;
  reference: string;
  description: string;
  foundAt: string;
  storageLocation: string;
  status: string;
  claimNotes?: string | null;
  returnedAt?: string | null;
  canDecideByCurrentUser?: boolean;
}

export interface ReceptionistDashboardPayload {
  timezone?: string;
  todayIso?: string;
  currentTimeMinutes?: number;
  counts?: {
    todaysVisitors?: number;
    activeVisitors?: number;
    expiredPasses?: number;
    todaysAppointments?: number;
    pendingAppointments?: number;
    admissionEnquiriesCount?: number;
    pendingEnquiriesCount?: number;
    contactEnquiriesCount?: number;
    openContactEnquiries?: number;
    pendingPickupsCount?: number;
    foundItemsCount?: number;
    openInboxThreads?: number;
    upcomingEventsCount?: number;
    pendingTasksCount?: number;
  };
  hosts?: ReceptionHostRow[];
  visitors?: FrontOfficeVisitorRow[];
  appointments?: ReceptionAppointmentRow[];
  pickupReleases?: PickupReleaseRow[];
  lostFound?: LostFoundRow[];
  hostelGatePasses?: Array<{
    id: string;
    passNumber: string;
    studentName?: string | null;
    admissionNumber?: string | null;
    hostelName?: string | null;
    pickupPersonName: string;
    purpose: string;
    status: string;
    validUntil: string;
    releasedAt?: string | null;
    pickupVerified?: boolean;
    returnedAt?: string | null;
  }>;
  pendingTasks?: Array<{
    id: string;
    category: string;
    title: string;
    description: string;
    priority: string;
  }>;
}

export interface ReceptionAttentionItem {
  id: string;
  title: string;
  subtitle: string;
  tone: "error" | "warning" | "accent";
  route: string;
}

export function isReceptionistAuthorized(
  bootstrap: MobileBootstrapPayload | null | undefined,
): boolean {
  if (!bootstrap) return false;
  const roles = new Set(bootstrap.workspaces.availableRoles);
  if (!roles.has("ADMIN") && !roles.has("EMPLOYEE")) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
  );
  return (
    roleKeys.has("RECEPTIONIST") ||
    roleKeys.has("FRONT_OFFICE_STAFF") ||
    roleNames.has("RECEPTIONIST") ||
    roleNames.has("FRONT OFFICE STAFF") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleKeys.has("PRINCIPAL") ||
    roleNames.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleKeys.has("SCHOOL_OWNER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleNames.has("SCHOOL ADMIN")
  );
}

export function isPureReceptionistRole(
  bootstrap: MobileBootstrapPayload | null | undefined,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
  );
  const hasBroader =
    roleKeys.has("SCHOOL_OWNER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleNames.has("SCHOOL ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleKeys.has("PRINCIPAL") ||
    roleNames.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleKeys.has("ACADEMIC_COORDINATOR") ||
    roleNames.has("ACADEMIC COORDINATOR");
  if (hasBroader) return false;
  return (
    roleKeys.has("RECEPTIONIST") ||
    roleKeys.has("FRONT_OFFICE_STAFF") ||
    roleNames.has("RECEPTIONIST") ||
    roleNames.has("FRONT OFFICE STAFF")
  );
}

export function hasReceptionPermission(
  bootstrap: MobileBootstrapPayload | null | undefined,
  ...perms: string[]
): boolean {
  if (!bootstrap) return false;
  const set = new Set(bootstrap.capabilities.permissions ?? []);
  return perms.some((p) => set.has(p));
}

export function invalidateReceptionist(queryClient: QueryClient): void {
  const prefixes = [
    "rec-dashboard",
    "rec-admission-enquiries",
    "rec-contact-enquiries",
    "rec-admission-apps",
    "rec-comm-inbox",
    "rec-search",
    "ops-reception",
  ];
  for (const key of prefixes) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}

export function findDuplicateActiveVisitor(
  visitors: FrontOfficeVisitorRow[],
  visitorName: string,
  organization?: string,
): FrontOfficeVisitorRow | null {
  const cleanName = visitorName.trim().toLowerCase();
  if (!cleanName) return null;
  const cleanOrg = organization?.trim().toLowerCase() ?? "";
  return (
    visitors.find((v) => {
      if (v.status !== "CHECKED_IN") return false;
      if (v.visitorName.trim().toLowerCase() !== cleanName) return false;
      if (cleanOrg && (v.organization ?? "").trim().toLowerCase() !== cleanOrg) return false;
      return true;
    }) ?? null
  );
}

export function findHostAppointmentConflict(
  appointments: ReceptionAppointmentRow[],
  hostEmployeeId: string | null | undefined,
  scheduledAtIso: string,
  windowMinutes = 30,
): ReceptionAppointmentRow | null {
  if (!hostEmployeeId) return null;
  const targetMs = Date.parse(scheduledAtIso);
  if (!Number.isFinite(targetMs)) return null;
  const windowMs = windowMinutes * 60 * 1000;
  return (
    appointments.find((appt) => {
      if (appt.hostEmployeeId !== hostEmployeeId) return false;
      if (appt.status === "CANCELLED" || appt.status === "NO_SHOW" || appt.status === "COMPLETED") {
        return false;
      }
      const existingMs = Date.parse(appt.scheduledAt);
      return Number.isFinite(existingMs) && Math.abs(existingMs - targetMs) < windowMs;
    }) ?? null
  );
}

export function classifyPassValidity(
  visitor: Pick<FrontOfficeVisitorRow, "status" | "passExpiresAt">,
  nowMs = Date.now(),
): "ACTIVE" | "EXPIRED" | "CHECKED_OUT" {
  if (visitor.status === "CHECKED_OUT") return "CHECKED_OUT";
  const exp = Date.parse(visitor.passExpiresAt);
  if (Number.isFinite(exp) && exp < nowMs) return "EXPIRED";
  return "ACTIVE";
}

export function buildReceptionAttentionItems(
  data: ReceptionistDashboardPayload | undefined,
  opts: {
    canViewVisitors: boolean;
    canViewEnquiries: boolean;
    canViewInbox: boolean;
  },
): ReceptionAttentionItem[] {
  const c = data?.counts;
  if (!c) return [];
  const items: ReceptionAttentionItem[] = [];

  if ((c.pendingPickupsCount ?? 0) > 0 && opts.canViewVisitors) {
    items.push({
      id: "pending-pickups",
      title: `${c.pendingPickupsCount} student pickup release(s) awaiting ID check`,
      subtitle: "Verify authorized pickup person and complete physical handover",
      tone: "error",
      route: "/(receptionist)/pickup-releases",
    });
  }

  if ((c.expiredPasses ?? 0) > 0 && opts.canViewVisitors) {
    items.push({
      id: "expired-passes",
      title: `${c.expiredPasses} checked-in visitor pass(es) expired`,
      subtitle: "Verify whether visitors remain on campus or record checkout",
      tone: "warning",
      route: "/(receptionist)/visitors",
    });
  }

  if ((c.pendingEnquiriesCount ?? 0) > 0 && opts.canViewEnquiries) {
    items.push({
      id: "pending-enquiries",
      title: `${c.pendingEnquiriesCount} admission enquiry lead(s) need follow-up`,
      subtitle: "Call or record callback status in Admission Enquiries",
      tone: "warning",
      route: "/(receptionist)/enquiries",
    });
  }

  if ((c.pendingAppointments ?? 0) > 0 && opts.canViewVisitors) {
    items.push({
      id: "pending-appointments",
      title: `${c.pendingAppointments} scheduled/requested appointment(s)`,
      subtitle: "Confirm host availability or mark arrivals completed",
      tone: "accent",
      route: "/(receptionist)/appointments",
    });
  }

  if ((c.openInboxThreads ?? 0) > 0 && opts.canViewInbox) {
    items.push({
      id: "open-inbox",
      title: `${c.openInboxThreads} open communication inbox thread(s)`,
      subtitle: "Reply or route parent and enquiry messages",
      tone: "accent",
      route: "/(receptionist)/enquiries",
    });
  }

  return items;
}
