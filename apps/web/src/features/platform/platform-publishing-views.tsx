import Link from "next/link";
import { AccessDeniedState, Badge, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformPublishingControlCenter } from "@/server/publishing/publication.service";
import { WebsitePublishingError } from "@/server/publishing/publishing-auth";
import { loadPublishingClientProps } from "@/features/portal/publishing-views";
import {
  WebsitePublishingPortalClient,
  type PublishingPortalMode,
} from "@/components/publishing/WebsitePublishingPortalClient";

export async function PlatformWebsitePublishingView({
  websiteId,
  mode,
}: {
  websiteId: string;
  mode: PublishingPortalMode;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }

  const render = await (async () => {
    try {
      const props = await loadPublishingClientProps({
        mode,
        websiteId,
        schoolName: "School Website",
        currentUserId: actor.userId,
        baseRoutePrefix: `/admin/websites/${websiteId}`,
      });

      return (
        <PageContainer className="space-y-6">
          <PageHeader
            eyebrow="Platform Website Publishing & SEO"
            title={`${props.websiteName}`}
            description="Centralized publication control, approval workflow, release history, technical SEO, and analytics oversight."
            actions={
              <div className="flex flex-wrap gap-2">
                <Link href={`/admin/websites/${websiteId}`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Overview
                </Link>
                <Link href={`/admin/websites/${websiteId}/publishing`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Publishing
                </Link>
                <Link href={`/admin/websites/${websiteId}/versions`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Versions
                </Link>
                <Link href={`/admin/websites/${websiteId}/seo`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  SEO
                </Link>
                <Link href={`/admin/websites/${websiteId}/analytics`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Analytics
                </Link>
              </div>
            }
          />
          <WebsitePublishingPortalClient {...props} />
        </PageContainer>
      );
    } catch (error) {
      if (error instanceof WebsitePublishingError && error.status === 403) {
        return (
          <PageContainer>
            <AccessDeniedState />
          </PageContainer>
        );
      }
      console.error("Platform website publishing console failed:", error);
      return (
        <PageContainer>
          <InlineAlert variant="error" title="Unable to load website publishing console">
            {error instanceof Error ? error.message : "Platform publishing error."}
          </InlineAlert>
        </PageContainer>
      );
    }
  })();
  return render;
}

const sections = {
  queue: ["Approvals", "publication-queue", "publishing", "Review release", "Oldest pending requests first"],
  scheduled: ["Schedule", "scheduled-publications", "publishing", "View publishing", "Upcoming releases first, followed by past runs"],
  history: ["History", "publication-history", "versions", "View versions", "Publication and rollback events, newest first"],
  "seo-issues": ["SEO findings", "seo-issues", "seo", "Review SEO", "Latest audit for each website, blocking issues first"],
} as const;

export async function PlatformGlobalPublishingCenterView({section, searchParams}: {
  section: keyof typeof sections; searchParams: Promise<{ page?: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const requested = Number((await searchParams).page);
  const page = Number.isSafeInteger(requested) && requested > 0 && requested <= 100000 ? requested : 1;
  const [title, path, destination, action, description] = sections[section];
  const href = "/admin/websites/" + path + "?page=";
  let rows;
  try {
    rows = await listPlatformPublishingControlCenter(section, page);
  } catch (error) {
    if (error instanceof WebsitePublishingError && error.status === 403) return <AccessDeniedState />;
    console.error("Publishing query failed", error);
  }
  return <PageContainer className="space-y-5">
    <PageHeader eyebrow="Website publishing" title={title} description={description}
      actions={<Link href="/admin/websites" className="text-sm text-primary hover:underline">All websites →</Link>} />
    <nav aria-label="Publishing" className="flex flex-wrap gap-2 rounded-xl border bg-card p-2">
      {Object.entries(sections).map(([key,[label,route]]) => <Link key={key} href={"/admin/websites/" + route}
        aria-current={section === key ? "page" : undefined}
        className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">{label}</Link>)}
    </nav>
    {!rows ? <InlineAlert variant="error">Unable to load this list. <a href={href + page} className="underline">Try again</a></InlineAlert> :
      <div className="divide-y rounded-xl border bg-card">
        {!rows.length && <p className="p-8 text-center text-sm text-muted-foreground">{page > 1 ? "No more records." : "Nothing to show in this queue."}</p>}
        {rows.slice(0,25).map(row => <article key={row.id} className="flex flex-wrap items-center gap-4 p-4 text-sm">
          <div className="min-w-0 flex-auto basis-56 break-words">
            <h2 className="font-semibold">{row.school}</h2>
            <p className="my-1 text-muted-foreground">{row.detail}</p>
            <time className="text-xs text-muted-foreground" dateTime={row.at.toISOString()}>{row.at.toISOString().slice(0,16).replace("T"," ")} UTC</time>
          </div>
          <Badge variant={/FAIL|BLOCK|REJECT/.test(row.status) ? "destructive" : "secondary"}>{row.status.replaceAll("_"," ")}</Badge>
          <Link href={"/admin/websites/" + row.websiteId + "/" + destination} className="rounded-lg border px-3 py-2 font-medium text-primary hover:bg-muted">{action}</Link>
        </article>)}
      </div>}
    {rows && (page > 1 || rows.length > 25) && <nav aria-label="Publication pages" className="flex gap-4 text-sm">
      <span className="mr-auto">Page {page}</span>
      {page > 1 && <Link href={href + (page-1)}>Previous</Link>}
      {rows.length > 25 && page < 100000 && <Link href={href + (page+1)}>Next</Link>}
    </nav>}
  </PageContainer>;
}
