import { isPortal, lookupBody, portalOrigin } from "@/server/marketing/verified-portal";
import { verifiedLookup, LookupDenied } from "@/server/marketing/verified-support.service";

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
  const origin = portalOrigin === "http://localhost" ? "http://" + h.get("host") : portalOrigin;
  if (
    !isPortal(h) ||
    h.get("origin") !== origin ||
    h.has("authorization") ||
    new URL(request.url).search
  )
    return reply(403);
  if (
    h.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(h.get("content-length")) > 2048
  )
    return reply(400);
  const body = lookupBody.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400);
  try {
    return reply(200, await verifiedLookup(body.data.context, body.data.selection));
  } catch (error) {
    return reply(error instanceof LookupDenied ? error.status : 403);
  }
}
