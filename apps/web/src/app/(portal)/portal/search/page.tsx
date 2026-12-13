import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { GlobalSearchPageClient } from "@/features/global-search/GlobalSearchPageClient";
import { executeGlobalErpSearch, SearchServiceError } from "@/server/search/search.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  const sp = await searchParams;
  const query = sp.q ?? "";
  const category = sp.category ?? "";

  const render = await (async () => {
    try {
      const result = await executeGlobalErpSearch({
        workspace,
        query,
        category: category || null,
        bypassRateLimit: true,
      });
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <PageHeader
            title="Global school ERP search"
            description="Search permitted navigation modules, branches, users, website pages, notices, admissions, invoices, and support tickets."
          />
          <GlobalSearchPageClient
            initialQuery={query}
            initialCategory={category}
            initialResult={result}
          />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof SearchServiceError && error.status === 403) {
        return function renderView() { return <AccessDeniedState />; };
      }
      throw error;
    }
  })();
  return render();
}
