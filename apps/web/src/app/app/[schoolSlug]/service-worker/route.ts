import { generateSchoolServiceWorkerScript } from "@arclivo/app-generator/pwa";
import { loadSchoolPwaRelease } from "@/server/school-pwa-release";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ schoolSlug: string }> },
) {
  const { schoolSlug } = await context.params;
  const release = await loadSchoolPwaRelease(schoolSlug);
  if (!release) return new Response(null, { status: 404 });

  const script = generateSchoolServiceWorkerScript({
    schoolSlug,
    assetVersion: release.assetVersion,
    offlineFallbackUrl: "/offline.html",
  });

  return new Response(script, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-store",
      "Service-Worker-Allowed": release.manifest.scope,
      Vary: "Host",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
