import { schoolLink, schoolReturn } from "@/features/platform/school-links";
import Link from "next/link";
import { z } from "zod";
import { notFound } from "next/navigation";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Button, Card, CardContent, Input, PageContainer, PageHeader } from "@arclivo/ui";
import { parseBillingPage } from "@/features/platform/billing-format";
import { CompanyCreateRecord } from "@/features/platform/company-create-record";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSchoolDetail, getPlatformSchools } from "@/server/platform/platform-reporting.service";
import { getCompanyTicketCategories } from "@/server/platform/platform-support.service";

const options = {
  branch: ["Add branch", "platform.branches.manage", "/admin/branches"],
  ticket: ["Create support ticket", "platform.support.create", "/admin/support/tickets"],
  article: ["Create knowledge article", "platform.knowledge_base.create", "/admin/support/knowledge-base"],
} as const;

export default async function CompanyCreatePage({ params, searchParams }: {
  params: Promise<{ kind: string }>; searchParams: Promise<{ q?: string; page?: string; schoolId?: string; origin?: string; returnTo?: string }>;
}) {
  const { kind } = await params;
  if (kind !== "branch" && kind !== "ticket" && kind !== "article") notFound();
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const [title, permission, back] = options[kind];
  const access = await authorizePlatformPermission({ actor, permission });
  if (!access.allowed || access.scope !== "PLATFORM") return <AccessDeniedState />;
  const input = await searchParams;
  const search = typeof input.q === "string" ? input.q.trim().slice(0, 100) : "";
  const page = parseBillingPage(input.page);
  const selectedId = z.uuid().safeParse(input.schoolId).data;
  const [schools, categories, selected] = await Promise.all([
    kind !== "article" ? getPlatformSchools(actor, { search, page, pageSize: 30 }) : null,
    kind === "ticket" ? getCompanyTicketCategories(actor) : [],
    selectedId && kind !== "article" ? getPlatformSchoolDetail(actor, selectedId) : null,
  ]);
  const results = schools?.items.filter((row) => row.status !== "ARCHIVED" && (kind !== "branch" || !["SUSPENDED", "INACTIVE"].includes(row.status)))
    .map((row) => ({ id: row.id, name: row.name, code: row.schoolCode })) ?? [];
  const initialSchool = selected && selected.status !== "ARCHIVED" &&
    (kind !== "branch" || !["SUSPENDED", "INACTIVE"].includes(selected.status)) ? selected : null;
  if (initialSchool && !results.some((row) => row.id === initialSchool.id)) {
    results.unshift({ id: initialSchool.id, name: initialSchool.name, code: initialSchool.schoolCode });
  }
  const from = kind === "branch" && typeof input.returnTo === "string" ? schoolReturn(input.returnTo).href : undefined;
  const schoolOrigin = kind === "branch" && input.origin === "school" && !!initialSchool;
  const branchBack = schoolOrigin && initialSchool ? schoolLink("/admin/schools/" + initialSchool.id + "/branches", from) :
    from?.startsWith("/admin/branches") ? from : undefined;
  const pageHref = (next: number) => "?" + new URLSearchParams({ q: search, page: String(next), ...(from && { returnTo: from }), ...(schoolOrigin && { origin: "school" }), ...(selectedId ? { schoolId: selectedId } : {}) });
  return <PageContainer width="content">
    <Link className="mb-3 inline-flex text-sm text-primary hover:underline" href={branchBack ?? back}>{schoolOrigin ? "Back to school branches" : "Back to directory"}</Link>
    <PageHeader title={title} />
    {schools && <div className="mb-4 space-y-2">
      <form className="flex flex-wrap items-end gap-2">
        {from && <input type="hidden" name="returnTo" value={from} />}
        {schoolOrigin && <input type="hidden" name="origin" value="school" />}
        {selectedId && <input type="hidden" name="schoolId" value={selectedId} />}
        <label className="grid gap-1 text-xs font-medium">Find a school <Input name="q" defaultValue={search} maxLength={100} /></label>
        <Button type="submit" size="sm" variant="outline">Search</Button>
      </form>
      <nav className="flex flex-wrap gap-4 text-sm text-primary" aria-label="School selection pages">
        {page > 0 && <Link href={pageHref(page - 1)}>Previous schools</Link>}
        {(page + 1) * schools.pageSize < schools.total && <Link href={pageHref(page + 1)}>More schools</Link>}
      </nav>
    </div>}
    <Card><CardContent>
      {kind !== "article" && !results.length ? <p className="text-sm text-muted-foreground">No eligible schools on this page.</p> :
        kind === "ticket" && !categories.length ? <p className="text-sm text-muted-foreground">There are no active support categories.</p> :
        <CompanyCreateRecord branchBack={branchBack} key={kind + page + search + (selectedId ?? "")} kind={kind} initialSchoolId={initialSchool?.id} schools={results} categories={categories} />}
    </CardContent></Card>
  </PageContainer>;
}
