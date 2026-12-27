import { join } from "node:path";
import sharp from "sharp";
import { brandAssets } from "@/features/marketing/brand/identity";

/** Render the admin sidebar artwork at the requested size, including for print. */
export function arclivoMark(side: number) {
  const source = join(process.cwd(), "public", brandAssets.darkSymbol);
  return sharp(source, { density: 1024 }).resize(side, side);
}
