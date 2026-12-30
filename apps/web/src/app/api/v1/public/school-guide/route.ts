import { z } from "zod";
import { schoolTopics } from "@/features/marketing/product-assistant/school-guide";
import {
  publicHostname,
  publicSchoolInfo,
  searchPublicSchools,
} from "@/server/marketing/public-school-guide.service";
import { visitorClient } from "@/server/marketing/visitor-controls";
import { checkPublicRateLimit } from "@/server/marketing/rate-limiter";

const key = z.string().regex(/^[a-f0-9]{24}$/);
const query = z.union([
  z.strictObject({
    q: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[\p{L}\p{M}\d .,'’&-]+$/u)
      .regex(/[\p{L}]/u),
  }),
  z.strictObject({
    site: z.string().max(253).regex(publicHostname),
    ref: key,
    branch: key.optional(),
    topic: z.enum(schoolTopics),
  }),
]);
function reply(status: number, data: unknown = null) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const h = request.headers;
  const category = h.get("x-arclivo-host-category");
  const siteOnly = category === "SCHOOL_PUBLIC_WEBSITE";
  if (
    !siteOnly &&
    category !== "PLATFORM_MARKETING" &&
    !(process.env.NODE_ENV === "development" && category === "API")
  )
    return reply(403);
  const address = visitorClient(h);
  if (!address) return reply(503);
  const limit = checkPublicRateLimit("school-guide:" + address, 40);
  if (!limit.allowed) {
    const response = reply(429);
    response.headers.set("Retry-After", String(limit.retryAfterSeconds));
    return response;
  }
  const params = new URL(request.url).searchParams;
  const parsed = query.safeParse(Object.fromEntries(params));
  if (!parsed.success || new Set(params.keys()).size !== params.size) return reply(400);
  const input = parsed.data;
  const schoolId = siteOnly ? h.get("x-arclivo-public-school-id") : null;
  if (siteOnly && (!schoolId || "q" in input || input.site !== h.get("x-arclivo-public-hostname")))
    return reply(403);
  try {
    if ("q" in input) return reply(200, await searchPublicSchools(input.q));
    const info = await publicSchoolInfo({ ...input, schoolId: schoolId ?? undefined });
    return info ? reply(200, info) : reply(404);
  } catch {
    return reply(503);
  }
}
