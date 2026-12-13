import { NextResponse } from "next/server";
import { generatePhase13InventoryManifest } from "@arclivo/website-builder";
import { requireBuilderActor } from "@/server/website-builder-api-helpers";

const PHASE_13_CATEGORY_TARGETS: Record<string, number> = {
  headers: 10,
  footers: 10,
  hero: 20,
  about: 10,
  academics: 10,
  facilities: 10,
  gallery: 10,
  testimonials: 5,
  admissions: 10,
  contact: 10,
  statistics: 5,
  announcements: 5,
  additional: 15,
};

export async function GET() {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;

  const manifest = generatePhase13InventoryManifest();
  const categories = [
    { key: "headers", label: "Headers", target: PHASE_13_CATEGORY_TARGETS.headers, count: manifest.counts.headers },
    { key: "footers", label: "Footers", target: PHASE_13_CATEGORY_TARGETS.footers, count: manifest.counts.footers },
    ...Object.entries(manifest.counts.bySectionCategory).map(([key, count]) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      target: PHASE_13_CATEGORY_TARGETS[key] ?? count,
      count,
    })),
  ];

  return NextResponse.json({
    data: {
      categories,
      summary: manifest.counts,
      incompleteCount: manifest.incompleteComponents.length,
    },
  });
}
