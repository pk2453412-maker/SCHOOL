import { observeAction } from "@/server/marketing/assistant-activity";
import { adminRequest, adminAssistant } from "@/server/platform/admin-assistant.service";
import { AdminDenied } from "@/server/platform/admin-assistant-views";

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
  const host = h.get("host")?.toLowerCase() ?? "";
  const admin = (
    process.env.PLATFORM_ADMIN_DOMAIN ?? "admin." + (process.env.PLATFORM_DOMAIN ?? "localhost")
  ).toLowerCase();
  const channel = h.get("x-arclivo-host-category");
  const local =
    process.env.NODE_ENV === "development" &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    ["PLATFORM_MARKETING", "PLATFORM_ADMIN", "API"].includes(channel ?? "");
  if (
    (!local && (host !== admin || channel !== "PLATFORM_ADMIN")) ||
    h.get("origin") !== (local ? "http://" : "https://") + host ||
    h.has("authorization") ||
    new URL(request.url).search
  )
    return reply(403);
  if (
    h.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(h.get("content-length")) > 12000
  )
    return reply(400);
  const parsed = adminRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400);
  try {
    return reply(
      200,
      await observeAction(request, "admin", parsed.data, () => adminAssistant(parsed.data)),
    );
  } catch (error) {
    return reply(error instanceof AdminDenied ? error.status : 403);
  }
}
