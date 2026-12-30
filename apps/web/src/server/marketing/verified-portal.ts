import "server-only";
import { z } from "zod";
import { lookupTopics } from "@/features/verified-support/lookup";
import { publicHostname } from "./public-school-guide.service";

const host = (
  process.env.PORTAL_DOMAIN || "portal." + (process.env.PLATFORM_DOMAIN || "localhost")
).toLowerCase();
const local = process.env.NODE_ENV === "development" && host === "localhost";
export const portalOrigin = local ? "http://localhost" : "https://" + host;

export function isPortal(headers: Headers) {
  const hostname = headers.get("host")?.toLowerCase().replace(/:\d+$/, "");
  const channel = headers.get("x-arclivo-host-category");
  return (
    hostname === host &&
    (channel === "SCHOOL_PORTAL" || (local && channel === "PLATFORM_MARKETING"))
  );
}

const ref = z.string().regex(/^[a-f0-9]{24}$/);
export const lookupContext = z.strictObject({
  site: z.string().max(253).regex(publicHostname),
  ref,
  branch: ref.optional(),
  topic: z.enum(lookupTopics),
  language: z.enum(["hi", "hinglish", "en"]),
});
export const lookupBody = z.strictObject({
  context: lookupContext,
  selection: z
    .strictObject({ key: z.string().regex(/^[a-f0-9]{64}$/), expires: z.number().int().positive() })
    .optional(),
});
