import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerResourcesWorkspace, type PartnerResourceArticle } from "@/features/sales/SalesPartnerResourcesWorkspace";
import { listPublishedKnowledgeArticles } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export default async function PartnerToolkitPage() {
  const published = await listPublishedKnowledgeArticles();
  const articles: PartnerResourceArticle[] = published
    .filter((article) => article.categoryKey.toLowerCase().includes("sales") || article.categoryKey.toLowerCase().includes("partner"))
    .map((article) => ({ ...article, publishedAt: article.publishedAt?.toISOString() ?? null }));
  return <PageContainer className="space-y-5">
    <PageHeader title="Sales toolkit" description="Published company sales guidance, product materials and partner resources." />
    <SalesPartnerResourcesWorkspace articles={articles} kind="toolkit" />
  </PageContainer>;
}
