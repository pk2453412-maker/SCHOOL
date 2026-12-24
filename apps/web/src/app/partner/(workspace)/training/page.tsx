import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerResourcesWorkspace, type PartnerResourceArticle } from "@/features/sales/SalesPartnerResourcesWorkspace";
import { listPublishedKnowledgeArticles } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export default async function PartnerTrainingPage() {
  const published = await listPublishedKnowledgeArticles();
  const articles: PartnerResourceArticle[] = published
    .filter((article) => article.categoryKey.toLowerCase().includes("training"))
    .map((article) => ({ ...article, publishedAt: article.publishedAt?.toISOString() ?? null }));
  return <PageContainer className="space-y-5">
    <PageHeader title="Training center" description="Partner learning resources published by Admin." />
    <SalesPartnerResourcesWorkspace articles={articles} kind="training" />
  </PageContainer>;
}
