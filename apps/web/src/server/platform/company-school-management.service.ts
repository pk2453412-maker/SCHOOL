import "server-only";
import { getBranchCapacity } from "./school-control-operations.service";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { companyTransaction } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";

const branchFields = z.object({
  schoolId: z.uuid(),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{1,31}$/),
  name: z.string().trim().min(2).max(200),
  email: z.email().max(254).optional(),
  phone: z.string().trim().max(40).optional(),
  city: z.string().trim().max(120).optional(),
  stateProvince: z.string().trim().max(120).optional(),
  addressLine1: z.string().trim().max(200).optional(),
}).strict();

export function addCompanySchoolBranch(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = branchFields.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Check the school, branch code, and contact details.", "INVALID_INPUT");
  const { schoolId, ...fields } = parsed.data;
  return companyTransaction(actor, "platform.branches.manage", async (tx, membershipId) => {
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${schoolId}, true)`;
    const [school] = await tx.$queryRaw<Array<{ status: string; timezone: string }>>`
      SELECT status::text, default_timezone AS timezone FROM schools WHERE id = ${schoolId}::uuid FOR UPDATE
    `;
    if (!school || ["ARCHIVED", "SUSPENDED", "INACTIVE"].includes(school.status)) {
      throw new PlatformReportingError("Select a school available for branch administration.", "INVALID_INPUT");
    }
    await getBranchCapacity(tx, schoolId);
    const existing = await tx.branch.findFirst({ where: { schoolId, code: fields.code }, select: { id: true } });
    if (existing) throw new PlatformReportingError("This branch code already exists for the selected school.", "INVALID_INPUT");
    const branch = await tx.branch.create({
      data: { ...fields, schoolId, timezone: school.timezone },
      select: { id: true, schoolId: true, name: true, code: true },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.branch.created", entityType: "Branch", entityId: branch.id, metadata: { schoolId, branchCode: branch.code },
    });
    return branch;
  });
}
