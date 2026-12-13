import { loadSchoolPwaRelease } from "@/server/school-pwa-release";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await context.params;
  const release = await loadSchoolPwaRelease(schoolSlug);
  if (!release) return new Response(null, { status: 404 });
  const script = [
    "// School app release " + release.id,
    "self.addEventListener('message', event => {",
    "  if (event.data === 'ACTIVATE_APPROVED_UPDATE') event.waitUntil(self.skipWaiting());",
    "});",
    "self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));",
  ].join("\n");
  return new Response(script, { headers: {
    "Content-Type": "text/javascript; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
