import { observeAction } from "@/server/marketing/assistant-activity";
import { isPortal, portalOrigin } from "@/server/marketing/verified-portal";
import { OwnerDenied, ownerRequest, ownerAssistant } from "@/server/school/owner-assistant.service";

function reply(status: number, data: unknown = null) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function POST(request: Request) {
  const h = request.headers;
  const host = h.get("host") ?? "";
  const local =
    process.env.NODE_ENV === "development" &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    h.get("x-arclivo-host-category") === "PLATFORM_MARKETING";
  if (
    (!local && !isPortal(h)) ||
    h.get("origin") !== (local ? "http://" + host : portalOrigin) ||
    h.has("authorization") ||
    new URL(request.url).search
  )
    return reply(403);
  if (
    h.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(h.get("content-length")) > 20000
  )
    return reply(400);
  const body = ownerRequest.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400);
  try {
    return reply(
      200,
      await observeAction(request, "owner", body.data, () => ownerAssistant(body.data)),
    );
  } catch (error) {
    return reply(error instanceof OwnerDenied ? error.status : 403);
  }
}
