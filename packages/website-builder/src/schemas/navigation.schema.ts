import { z } from "zod";
import { safeHrefSchema, shortLabelSchema } from "./common.schema";

export const websiteNavigationChildSchema = z
  .object({
    label: shortLabelSchema,
    href: safeHrefSchema,
    kind: z.enum(["internal", "external", "login", "cta"]).optional(),
    enabled: z.boolean().optional(),
    order: z.number().int().min(0).max(200).optional(),
    openInNewTab: z.boolean().optional(),
    badge: shortLabelSchema.optional(),
  })
  .strict();

export const websiteNavigationItemSchema = websiteNavigationChildSchema
  .extend({
    children: z.array(websiteNavigationChildSchema).max(12).optional(),
  })
  .strict();

export const websiteNavigationSchema = z.array(websiteNavigationItemSchema).max(40);
