import { z } from "zod";

const requestIdSchema = z.string().trim().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/);

export const platformContextSchema = z
  .object({
    userId: z.uuid(),
    platformMembershipId: z.uuid(),
    platformSchoolId: z.uuid().optional(),
    requestId: requestIdSchema.optional(),
  })
  .strict();

export type PlatformContext = z.infer<typeof platformContextSchema>;
