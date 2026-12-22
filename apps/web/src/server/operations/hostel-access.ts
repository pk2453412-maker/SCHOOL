import "server-only";
import type { Prisma } from "@arclivo/database/client";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import type { SchoolAuthorizationSummary } from "@arclivo/permissions/server";
import {
  assertOperationsBranchAccess,
  OperationsServiceError,
  type OperationsTransactionScope,
} from "./operations-auth";

export function hostelPermissionApplies(
  summary: SchoolAuthorizationSummary,
  schoolId: string,
  branchId: string | null,
  permission: string,
) {
  const applies = (grant: SchoolAuthorizationSummary["grants"][number]) =>
    grant.permissionKey === permission &&
    (!grant.schoolId || grant.schoolId === schoolId) &&
    ((grant.scopes.includes("SCHOOL") && !grant.branchId && !grant.restrictedResourceIds.length) ||
      (branchId !== null &&
        grant.scopes.includes("BRANCH") &&
        (grant.branchId === branchId || grant.restrictedResourceIds.includes(branchId))));
  return summary.grants.some(applies) && !summary.denies.some(applies);
}

export async function hostelAccess(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
) {
  const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, scope.actor);
  const restricted =
    summary.roleKeys.includes("HOSTEL_WARDEN") &&
    !hostelPermissionApplies(summary, scope.schoolId, scope.branchId, "hostel.manage_assignments");
  const assignments = restricted
    ? await tx.hostelStaffAssignment.findMany({
        where: { schoolId: scope.schoolId, userId: scope.actor.userId, active: true },
      })
    : [];
  const memberships = await tx.branchMembership.findMany({
    where: { schoolId: scope.schoolId, membershipId: scope.actor.membershipId!, isActive: true },
    select: { branchId: true },
  });
  const schoolWide = hostelPermissionApplies(summary, scope.schoolId, null, "hostel.view");
  const branchWhere = scope.branchId
    ? schoolWide
      ? { OR: [{ branchId: scope.branchId }, { branchId: null }] }
      : { branchId: scope.branchId }
    : schoolWide
      ? {}
      : { branchId: { in: memberships.map((m) => m.branchId) } };
  const candidates = await tx.hostel.findMany({
    where: {
      schoolId: scope.schoolId,
      ...branchWhere,
      ...(restricted ? { id: { in: assignments.map((a) => a.hostelId) } } : {}),
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  const hostels = candidates.filter((hostel) =>
    hostelPermissionApplies(summary, scope.schoolId, hostel.branchId, "hostel.view"),
  );
  const roomWhere: Prisma.HostelRoomWhereInput = {
    schoolId: scope.schoolId,
    hostelId: { in: hostels.map((h) => h.id) },
    ...(restricted
      ? {
          OR: assignments.map((a) => ({
            hostelId: a.hostelId,
            ...(a.buildingId ? { buildingId: a.buildingId } : {}),
            ...(a.floorId ? { floorId: a.floorId } : {}),
          })),
        }
      : {}),
  };
  // Prisma treats an empty OR as false, deliberately denying unassigned wardens.
  const rooms = await tx.hostelRoom.findMany({
    where: roomWhere,
    orderBy: [{ buildingName: "asc" }, { roomNumber: "asc" }],
  });
  return {
    summary,
    restricted,
    assignments,
    hostels,
    rooms,
    hostelIds: hostels.map((h) => h.id),
    roomIds: rooms.map((r) => r.id),
  };
}

export async function assertHostelAccess(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  permission: string,
  hostelId: string,
  roomId?: string | null,
  requireWholeHostel = false,
) {
  const access = await hostelAccess(tx, scope);
  const hostel = access.hostels.find((h) => h.id === hostelId);
  if (!hostel || (roomId && !access.rooms.some((r) => r.id === roomId && r.hostelId === hostelId)))
    throw new OperationsServiceError(
      "This hostel, building or floor is outside your assignment.",
      403,
      "HOSTEL_ASSIGNMENT_REQUIRED",
    );
  if (!hostelPermissionApplies(access.summary, scope.schoolId, hostel.branchId, permission))
    throw new OperationsServiceError(
      "This permission does not apply to the hostel branch.",
      403,
      "HOSTEL_PERMISSION_REQUIRED",
    );
  if (
    requireWholeHostel &&
    access.restricted &&
    !access.assignments.some((a) => a.hostelId === hostelId && !a.buildingId && !a.floorId)
  )
    throw new OperationsServiceError(
      "A whole-hostel assignment is required for this operation.",
      403,
      "HOSTEL_SCOPE_REQUIRED",
    );
  await assertOperationsBranchAccess(tx, scope, permission, hostel.branchId);
  return access;
}
