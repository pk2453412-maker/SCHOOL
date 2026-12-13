import { z } from "zod";
import type { WebsiteRenderContext, WebsiteRenderMode } from "../types";

const contextSchema = z
  .object({
    schoolId: z.uuid(),
    websiteId: z.uuid(),
    hostname: z.string().min(1).max(253),
    canonicalHostname: z.string().min(1).max(253),
    releaseId: z.string().min(1).max(128),
    locale: z.string().min(2).max(16),
    mode: z.enum(["published", "preview"]),
  })
  .strict();

export function createTrustedWebsiteRenderContext(input: {
  schoolId: string;
  websiteId: string;
  hostname: string;
  canonicalHostname: string;
  releaseId: string;
  locale?: string;
  mode: WebsiteRenderMode;
}): WebsiteRenderContext {
  return contextSchema.parse({
    ...input,
    locale: input.locale || "en",
  });
}
