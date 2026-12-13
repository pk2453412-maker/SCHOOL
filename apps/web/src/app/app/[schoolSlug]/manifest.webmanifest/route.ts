import { loadSchoolPwaRelease } from "@/server/school-pwa-release";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await context.params;
  const release = await loadSchoolPwaRelease(schoolSlug);
  if (!release) return new Response(null, { status: 404 });
  return Response.json(release.manifest, { headers: {
    "Content-Type": "application/manifest+json", "Cache-Control": "no-store", Vary: "Host",
  } });
}
