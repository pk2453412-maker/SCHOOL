import { NextResponse } from "next/server";
import { getPrismaClient } from "@arclivo/database/client";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim().slice(0, 100);
  const articles = await getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.public_kb_resolution', 'enabled', true)`;
    return tx.knowledgeBaseArticle.findMany({
    where: {
      audience: "PUBLIC",
      status: "PUBLISHED",
      publishedAt: { not: null },
      ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { summary: { contains: search, mode: "insensitive" } }] } : {}),
    },
    orderBy: { publishedAt: "desc" },
    take: 50,
    select: { slug: true, title: true, summary: true, categoryKey: true, publishedAt: true },
    });
  });
  return NextResponse.json({ data: articles });
}
