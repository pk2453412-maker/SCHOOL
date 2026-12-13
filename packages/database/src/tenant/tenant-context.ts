import { z } from "zod";

const requestIdSchema = z.string().trim().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/);

export const tenantContextSchema = z
  .object({
    schoolId: z.uuid(),
    branchId: z.uuid().optional(),
    academicSessionId: z.uuid().optional(),
    requestId: requestIdSchema.optional(),
    actorId: z.uuid().optional(),
    actorMembershipId: z.uuid().optional(),
    platformMembershipId: z.uuid().optional(),
  })
  .strict()
  .refine(
    ({ actorMembershipId, platformMembershipId }) =>
      !(actorMembershipId && platformMembershipId),
    "A tenant transaction cannot use school and platform membership identities at once",
  );

export type TenantContext = z.infer<typeof tenantContextSchema>;
