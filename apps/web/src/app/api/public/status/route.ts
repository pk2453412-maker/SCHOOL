import { successResponse } from "@/server/api-response";
import { getPrismaClient } from "@arclivo/database/client";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.PUBLIC_STATUS_ENABLED !== "true") {
    return successResponse({
      enabled: false,
      services: [],
      incidents: [],
      maintenance: [],
      checkedAt: new Date().toISOString(),
    });
  }
  const result = await getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.public_status_resolution', 'enabled', true)`;
    const incidents = await tx.platformIncident.findMany({
      where: { publishedAt: { not: null }, resolvedAt: null },
      orderBy: { detectedAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        severity: true,
        status: true,
        affectedServices: true,
        publicSummary: true,
        detectedAt: true,
        resolvedAt: true,
      },
    });
    return incidents;
  });
  return successResponse({
    enabled: true,
    services: [],
    incidents: result,
    maintenance: [],
    checkedAt: new Date().toISOString(),
  });
}
