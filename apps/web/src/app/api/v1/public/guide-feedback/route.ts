import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { visitorClient } from "@/server/marketing/visitor-controls";
import { checkPublicRateLimit } from "@/server/marketing/rate-limiter";
import { departmentCodes } from "@/features/marketing/product-assistant/visitor-departments";

const rating = z.strictObject({
  language: z.enum(["en", "hi", "hinglish"]),
  department: z.enum(departmentCodes),
  outcome: z.enum(["helpful", "unresolved", "unmatched", "abandoned"]),
});
export async function POST(request: Request) {
  const h = request.headers;
  const host = h.get("host");
  const category = h.get("x-arclivo-host-category");
  const dev = process.env.NODE_ENV === "development";
  const address = visitorClient(h);
  if (
    !host ||
    !address ||
    (category !== "PLATFORM_MARKETING" && !(dev && category === "API")) ||
    (h.get("origin") !== "https://" + host && !(dev && h.get("origin") === "http://" + host)) ||
    new URL(request.url).search
  )
    return new Response(null, { status: 403 });
  if (
    h.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(h.get("content-length")) > 256
  )
    return new Response(null, { status: 400 });
  if (!checkPublicRateLimit("guide-rating:" + address, 12).allowed)
    return new Response(null, { status: 429 });
  const data = rating.safeParse(await request.json().catch(() => null));
  if (!data.success) return new Response(null, { status: 400 });
  const { language, department, outcome } = data.data;
  try {
    await getPrismaClient()
      .$executeRaw`SELECT public.assistant_vote(${language},${department},${outcome})`;
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
