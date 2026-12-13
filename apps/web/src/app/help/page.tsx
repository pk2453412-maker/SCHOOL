import { Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";

export const dynamic = "force-dynamic";

export default async function PublicHelpCenterPage() {
  const articles = await getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.public_kb_resolution', 'enabled', true)`;
    return tx.knowledgeBaseArticle.findMany({
      where: { audience: "PUBLIC", status: "PUBLISHED", publishedAt: { not: null } },
      orderBy: { publishedAt: "desc" },
      take: 50,
      select: { id: true, slug: true, title: true, summary: true, categoryKey: true },
    });
  });
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Help center" description="Published product guidance and troubleshooting articles." />
      {articles.length === 0 ? (
        <Card><CardHeader><CardTitle>No published articles</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Published public articles will appear here.</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {articles.map((article) => (
            <Card key={article.id}>
              <CardHeader className="flex-row items-center justify-between"><CardTitle>{article.title}</CardTitle><Badge variant="secondary">{article.categoryKey}</Badge></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground">{article.summary}</p></CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
