import Link from "next/link";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Badge, Button, Card, CardContent, Input, NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingDate } from "@/features/platform/billing-format";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanySchoolPopulation } from "@/server/platform/company-school-insights.service";
import { getCompanySchoolCatalog, schoolCatalogStatuses } from "@/server/platform/school-catalog.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";

const fields = ["q","status","state","district","city","board","plan","type","subscription","due","from","to","source","owner","website","app","capacity","followUp","demo","ids","sort","page"] as const;
const pretty = (value: string) => value.toLowerCase().replaceAll("_", " ").replace(/^./, (char) => char.toUpperCase());

export default async function PlatformSchoolsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  const values = Object.fromEntries(fields.flatMap((field) => {
    const value = field === "q" ? params.q ?? params.search : params[field];
    return typeof value === "string" && value.trim() ? [[field, value.trim()]] : [];
  }));
  try {
    const modes = { modules: ["School feature control", "modules"], usage: ["School usage", "usage"], activity: ["School activity", "activity"] } as const;
    const view = typeof params.view === "string" && Object.hasOwn(modes, params.view) ? params.view as keyof typeof modes : null;
    const demo = values.demo === "only";
    const [catalog, canCreate, canExport] = await Promise.all([
      getCompanySchoolCatalog(actor, values),
      authorizePlatformPermission({ actor, permission: "platform.schools.create" }),
      authorizePlatformPermission({ actor, permission: "platform.schools.reports.export" }),
    ]);
    const stats = await getCompanySchoolPopulation(actor, catalog.items.map((school) => school.id)).catch(() => []);
    const query = new URLSearchParams(values);
    query.delete("page");
    const pageLink = (page: number) => {
      const next = new URLSearchParams(query); next.set("page", String(page)); if (view) next.set("view", view); return "/admin/schools?" + next.toString();
    };
    function select(name: string, label: string, options: readonly (string | readonly [string, string])[]) {
      return <label className="grid gap-1 text-xs font-medium">{label}<NativeSelect name={name} defaultValue={values[name] ?? ""}>
        <option value="">Any</option>{options.map((option) => {
          const [value, copy] = typeof option === "string" ? [option, pretty(option)] : option;
          return <option key={value} value={value}>{copy}</option>;
        })}
      </NativeSelect></label>;
    }
    return <PageContainer className="space-y-5">
      <PageHeader title={demo ? "Demo schools" : view ? modes[view][0] : "School directory"} description="Find schools by lifecycle, subscription, location or ownership."
        actions={<>
          {canExport.allowed && <Button asChild variant="outline"><Link prefetch={false} href={"/api/platform/schools/catalog?format=csv&" + query}>Export CSV</Link></Button>}
          {canCreate.allowed && <Button asChild><Link href="/admin/schools/new">Add school</Link></Button>}
        </>} />
      <Card><CardContent>
        <form className="grid gap-3">
          {demo && <input type="hidden" name="demo" value="only" />}
          {view && <input type="hidden" name="view" value={view} />}
          {values.ids && <input type="hidden" name="ids" value={values.ids} />}
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid min-w-48 flex-1 gap-1 text-xs font-medium">School search<Input name="q" defaultValue={values.q} maxLength={120} placeholder="Name, school code, contact or domain" /></label>
            {select("status", "School status", schoolCatalogStatuses)}
            {select("sort", "Sort", [["recent", "Newest first"], ["name", "Name A–Z"], ["renewal", "Renewal date"]])}
            <Button type="submit">Apply</Button>
          </div>
          <details open={fields.slice(2, -2).some((field) => !!values[field])}>
            <summary className="cursor-pointer text-sm font-medium text-primary">Advanced filters</summary>
            <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
              {(["state","district","city","board","plan"] as const).map((field) => <label key={field} className="grid gap-1 text-xs font-medium">{pretty(field)}<Input name={field} defaultValue={values[field]} maxLength={120} /></label>)}
              {select("type", "School type", ["PUBLIC","PRIVATE","CHARTER","INTERNATIONAL","OTHER"])}
              {select("subscription", "Subscription", ["TRIALING","PENDING_PAYMENT","ACTIVE","PAST_DUE","GRACE_PERIOD","EXPIRED","SUSPENDED","CANCELLED"])}
              {select("due", "Renewal due", [["7","Next 7 days"],["15","Next 15 days"],["30","Next 30 days"]])}
              {select("source", "Acquisition", [["partner","Assigned Sales Partner"],["direct","Reported direct"],["unattributed","No linked partner"]])}
              {select("capacity", "Plan usage", [["AT_LIMIT","At or above a limit"],["APPROACHING","Approaching a limit"]])}
              {select("followUp", "Follow-up", [["scheduled","Scheduled"],["due","Due or overdue"]])}
              {select("owner", "School owner", [["missing","Missing active owner"]])}
              {select("website", "Website status", ["MISSING","UNPUBLISHED","PUBLISHED","SUSPENDED"])}
              {select("app", "Application status", ["MISSING","DRAFT","CONFIGURED","BUILDING","READY","SUSPENDED","ARCHIVED"])}
              {(["from","to"] as const).map((field) => <label key={field} className="grid gap-1 text-xs font-medium">Registered {field}<Input type="date" name={field} defaultValue={values[field]} /></label>)}
            </div>
          </details>
          {query.size > 0 && <Link className="text-sm text-primary hover:underline" href="/admin/schools">Clear filters</Link>}
        </form>
      </CardContent></Card>
      {catalog.items.length ? <>{!demo && <form id="school-batch" action="/admin/schools/review"><Button type="submit" variant="outline" size="sm">Review selected schools</Button></form>}<Card className="min-w-0"><CardContent className="overflow-x-auto">
        <table className="w-full min-w-[80rem] text-left text-sm">
          <thead className="sticky top-0 border-b border-border bg-muted text-xs text-muted-foreground"><tr>
            {[...(!demo ? ["Select"] : []), "School","Owner & contact","Location","Board","Usage","Subscription","Registered","Renewal","Sales Partner","Actions"].map((label) => <th scope="col" key={label} className="p-3">{label}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-border">{catalog.items.map((school) => {
            const usage = stats.find((row) => row.school_id === school.id);
            const path = "/admin/schools/" + school.id;
            const schoolHref = view ? path + "/" + modes[view][1] : path;
            return <tr key={school.id} className="hover:bg-muted/40">
              {!demo && <td className="p-3"><input type="checkbox" name="school" value={school.id} form="school-batch" aria-label={"Select " + school.name} /></td>}
              <td className="max-w-56 p-3"><div className="flex items-start gap-2">
                {usage?.logo ? <img src={"/api/public/website-media/" + school.id + "/" + usage.logo} width={30} height={30} loading="lazy" alt="" className="rounded object-contain" /> : null}
                <div><Link href={schoolHref} className="block break-words font-semibold text-primary hover:underline">{school.name}</Link>
                  <span className="text-xs text-muted-foreground">{school.code}</span>{school.demo_expires_at && <p className="text-xs text-muted-foreground">Demo review {formatBillingDate(school.demo_expires_at)}</p>}<div><Badge variant={school.status === "ACTIVE" ? "success" : "outline"}>{pretty(school.status)}</Badge></div>
                </div>
              </div></td>
              <td className="max-w-48 break-words p-3"><div>{school.owner ?? "—"}</div><p className="text-xs text-muted-foreground">{school.email ?? school.phone ?? "—"}</p></td>
              <td className="max-w-44 p-3">{[school.city, school.district, school.state].filter(Boolean).join(", ") || "—"}</td>
              <td className="p-3">{school.board ?? "—"}</td>
              <td className="whitespace-nowrap p-3 text-xs"><div>{school.branches} branches</div>{usage && <><div>{usage.students} students</div><div>{usage.employees} employees</div></>}</td>
              <td className="p-3"><div>{school.plan ?? "—"}</div><p className="text-xs text-muted-foreground">{school.subscription ? pretty(school.subscription) : "Unassigned"}</p></td>
              <td className="whitespace-nowrap p-3">{formatBillingDate(school.created_at)}</td>
              <td className="whitespace-nowrap p-3">{formatBillingDate(school.renewal)}</td>
              <td className="max-w-36 break-words p-3">{school.partner ?? "—"}</td>
              <td className="p-3"><details><summary className="cursor-pointer text-primary">Manage</summary>
                <div className="mt-2 grid w-36 gap-2 text-xs">{[["Overview",""],["Edit profile","/profile"],["Accounts","/accounts"],["Branches","/branches"],["Subscription","/subscription"],["Modules","/modules"],["Activity","/activity"],["Lifecycle","/lifecycle"]].map(([label, href]) =>
                  <Link className="text-primary hover:underline" key={href} href={path + href}>{label}</Link>)}</div>
              </details></td>
            </tr>;
          })}</tbody>
        </table>
      </CardContent></Card></> : <Card><CardContent className="grid gap-3 py-6 text-sm">
        <p>{query.size ? "No schools match these filters." : "No schools have been created yet."}</p>
        {canCreate.allowed && <Link className="text-primary hover:underline" href="/admin/schools/new">Add a school</Link>}
      </CardContent></Card>}
      <nav aria-label="School directory pages" className="flex flex-wrap gap-4 text-sm text-muted-foreground">
        <span>{catalog.total.toLocaleString("en-IN")} schools</span>
        {catalog.total > 5000 && <span>CSV includes the first 5,000 matching schools.</span>}
        {catalog.page > 0 && <Link className="text-primary hover:underline" href={pageLink(catalog.page - 1)}>Previous</Link>}
        {(catalog.page + 1) * catalog.size < catalog.total && <Link className="text-primary hover:underline" href={pageLink(catalog.page + 1)}>Next</Link>}
      </nav>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    if (error instanceof PlatformReportingError && error.status === 400) return <PageContainer>
      <p role="alert" className="mb-3 text-sm text-destructive">{error.message}</p><Link className="text-primary hover:underline" href="/admin/schools">Reset filters</Link>
    </PageContainer>;
    throw error;
  }
}
