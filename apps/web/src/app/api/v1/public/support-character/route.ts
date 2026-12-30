import { publishedCharacter } from "@/server/platform/character-studio.service";
export async function GET() {
  try {
    return Response.json(await publishedCharacter(), {
      headers: { "Cache-Control": "public, max-age=15, must-revalidate" },
    });
  } catch {
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
