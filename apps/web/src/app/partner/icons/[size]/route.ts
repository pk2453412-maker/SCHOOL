import { brandColors } from "@/features/marketing/brand/identity";
import { arclivoMark } from "@/server/arclivo-mark";

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  if (size !== "192.png" && size !== "512.png" && size !== "180.png") return new Response(null, { status: 404 });
  const dimension = Number.parseInt(size, 10);
  // Keep the gate inside the circular safe area of the maskable 192px icon.
  const padding = dimension === 192 ? 20 : 0;
  const side = dimension - 2 * padding;
  const png = await arclivoMark(side)
    .flatten({ background: brandColors.navy })
    .extend({ top: padding, right: padding, bottom: padding, left: padding, background: brandColors.navy })
    .png()
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}
