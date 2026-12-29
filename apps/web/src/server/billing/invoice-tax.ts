import { z } from "zod";

export const invoiceTaxSettings = z
  .object({
    mode: z.enum(["EXCLUSIVE", "INCLUSIVE"]),
    code: z
      .string()
      .trim()
      .regex(/^[A-Z0-9._-]{1,64}$/),
    basisPoints: z.coerce.number().int().min(0).max(10000),
  })
  .strict();
