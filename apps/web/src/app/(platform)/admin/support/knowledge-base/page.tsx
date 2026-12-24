import Link from "next/link";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Button, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPublishedKnowledgeArticles, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export default async function KnowledgeBaseAdminPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const create = await authorizePlatformPermission({ actor, permission: "platform.knowledge_base.create" });
  const render = await (async () => {
    try {
      const articles = await listPublishedKnowledgeArticles(actor);
      return function renderView() { return (
        <PageContainer className="space-y-5">
          <PageHeader actions={create.allowed ? <Button asChild><Link href="/admin/create/article">Create article</Link></Button> : undefined} title="Knowledge base" description="Review published and draft knowledge articles." />
          {articles.length === 0 ? <Card><CardHeader><CardTitle>No articles</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">No knowledge articles have been saved yet.</CardContent></Card> : (
            <div className="grid gap-3">{articles.map((article) => <Card key={article.id}><CardHeader><CardTitle>{article.title}</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">{article.status} · {article.categoryKey}</CardContent></Card>)}</div>
          )}
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof PlatformSupportError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
