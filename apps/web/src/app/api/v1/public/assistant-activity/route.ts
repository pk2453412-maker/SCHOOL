import { clientEvent } from "@/features/marketing/product-assistant/activity-schema";
import { recordClient } from "@/server/marketing/assistant-activity";
import { visitorClient } from "@/server/marketing/visitor-controls";
import { checkPublicRateLimit } from "@/server/marketing/rate-limiter";
export async function POST(request: Request) {
  const h = request.headers,
    host = h.get("host"),
    ip = visitorClient(h);
  const protocol = process.env.NODE_ENV === "development" ? "http://" : "https://";
  if (!host || !ip || h.get("origin") !== protocol + host || h.has("authorization"))
    return new Response(null, { status: 403 });
  if (
    h.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(h.get("content-length")) > 16000
  )
    return new Response(null, { status: 400 });
  if (!checkPublicRateLimit("ai-activity:" + ip, 120).allowed)
    return new Response(null, { status: 429 });
  const body = clientEvent.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 400 });
  return new Response(null, {
    status: await recordClient(h, body.data).catch(() => 503),
    headers: { "Cache-Control": "no-store" },
  });
}
