import { Download, Plus, SlidersHorizontal, X } from "lucide-react";
import { SchoolSelection } from "@/features/platform/school-directory-tools";
import { schoolLink } from "@/features/platform/school-links";
import { schoolNavigation } from "@/server/platform/school-navigation";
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
    const modes = { modules: "School feature control", usage: "School usage", activity: "School activity" } as const;
    const view = typeof params.view === "string" && Object.hasOwn(modes, params.view) ? params.view as keyof typeof modes : null;
    const demo = values.demo === "only";
    const [catalog, canCreate, canExport, { visible, sections }] = await Promise.all([
      getCompanySchoolCatalog(actor, values),
      authorizePlatformPermission({ actor, permission: "platform.schools.create" }),
      authorizePlatformPermission({ actor, permission: "platform.schools.reports.export" }),
      schoolNavigation(actor),
    ]);
    if (view && !visible.has(view)) return <AccessDeniedState />;
    const stats = visible.has("usage") && catalog.items.length ? await getCompanySchoolPopulation(actor, catalog.items.map((school) => school.id)).catch(() => null) : [];
    const query = new URLSearchParams(values);
    if (view) query.set("view", view);
    const from = "/admin/schools" + (query.size ? "?" + query : "");
    query.delete("page");
    const exportQuery = new URLSearchParams(query);
    exportQuery.delete("view");
    const reset = new URLSearchParams();
    if (view) reset.set("view", view);
    if (demo) reset.set("demo", "only");
    const clear = "/admin/schools" + (reset.size ? "?" + reset : "");
    const applied = [...query].filter(([key]) => !["sort","demo","view"].includes(key));
    function changeFilter(key: string, value?: string) {
      const next = new URLSearchParams(query);
      if (value) next.set(key, value);
      else next.delete(key);
      return "/admin/schools" + (next.size ? "?" + next : "");
    }
    const pageLink = (page: number) => {
      const next = new URLSearchParams(query); next.set("page", String(page)); return "/admin/schools?" + next.toString();
    };
    function select(name: string, label: string, options: readonly (string | readonly [string, string])[]) {
      return <label className="grid gap-1 text-xs font-medium">{label}<NativeSelect name={name} defaultValue={values[name] ?? ""}>
        <option value="">Any</option>{options.map((option) => {
          const [value, copy] = typeof option === "string" ? [option, pretty(option)] : option;
          return <option key={value} value={value}>{copy}</option>;
        })}
      </NativeSelect></label>;
    }
    return <PageContainer className="space-y-5 school-directory">
      <PageHeader title={demo ? "Demo schools" : view ? modes[view] : "School directory"} description={catalog.total.toLocaleString("en-IN") + (catalog.total === 1 ? " school" : " schools") + (applied.length ? " matching your filters" : " in this directory")}
        actions={<>
          {canExport.allowed && <Button asChild variant="outline"><a href={"/api/platform/schools/catalog?format=csv&" + exportQuery} download><Download size={15} />Export CSV</a></Button>}
          {canCreate.allowed && <Button asChild><Link href={schoolLink("/admin/schools/new",from)}><Plus size={16} />Add school</Link></Button>}
        </>} />
      <nav aria-label="Filter by school status" className="school-tabs">
        {[["", "All statuses"], ["ACTIVE", "Active"], ["PENDING", "Pending"], ["TRIAL", "Trial"], ["SUSPENDED", "Suspended"]].map(([key,label]) =>
          <Link key={key} href={changeFilter("status",key)} prefetch={false} aria-current={(values.status ?? "") === key ? "page" : undefined}>{label}</Link>)}
        <Link className="ml-auto" href="/admin/schools/onboarding">Onboarding →</Link>
      </nav>
      <Card className="school-filters"><CardContent className="p-4">
        <form key={from} className="grid gap-3">
          {demo && <input type="hidden" name="demo" value="only" />}
          {view && <input type="hidden" name="view" value={view} />}
          {values.ids && <input type="hidden" name="ids" value={values.ids} />}
          <div className="school-quick">
            <label className="grid min-w-48 flex-1 gap-1 text-xs font-medium">School search<Input name="q" defaultValue={values.q} maxLength={120} placeholder="Name, school code, contact or domain" /></label>
            {select("status", "School status", schoolCatalogStatuses)}
            {select("sort", "Sort", [["recent", "Newest first"], ["name", "Name A–Z"], ["renewal", "Renewal date"]])}
            <Button type="submit">Apply</Button>
          </div>
          <details>
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium text-primary"><SlidersHorizontal size={15} />Advanced filters</summary>
            <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
              {(["state","district","city","board","plan"] as const).map((field) => <label key={field} className="grid gap-1 text-xs font-medium">{pretty(field)}<Input name={field} defaultValue={values[field]} maxLength={120} /></label>)}
              {select("type", "School type", ["PUBLIC","PRIVATE","CHARTER","INTERNATIONAL","OTHER"])}
              {select("subscription", "Subscription", ["TRIALING","PENDING_PAYMENT","ACTIVE","PAST_DUE","GRACE_PERIOD","EXPIRED","SUSPENDED","CANCELLED"])}
              {select("due", "Renewal due", [["7","Next 7 days"],["15","Next 15 days"],["30","Next 30 days"]])}
              {select("source", "Acquisition", [["partner","Assigned Sales Partner"],["direct","Reported direct"],["unattributed","No linked partner"]])}
              {visible.has("usage") && select("capacity", "Plan usage", [["AT_LIMIT","At or above a limit"],["APPROACHING","Approaching a limit"]])}
              {select("followUp", "Follow-up", [["scheduled","Scheduled"],["due","Due or overdue"]])}
              {select("owner", "School owner", [["missing","Missing active owner"]])}
              {select("website", "Website status", ["MISSING","UNPUBLISHED","PUBLISHED","SUSPENDED"])}
              {select("app", "Application status", ["MISSING","DRAFT","CONFIGURED","BUILDING","READY","SUSPENDED","ARCHIVED"])}
              {(["from","to"] as const).map((field) => <label key={field} className="grid gap-1 text-xs font-medium">Registered {field}<Input type="date" name={field} defaultValue={values[field]} /></label>)}
            </div>
          </details>
          {(!!applied.length || values.sort) && <div className="filter-chips">
            {applied.map(([key, value]) => <Link prefetch={false} key={key} href={changeFilter(key)}
              aria-label={"Remove " + key + " filter"}>
              {key === "ids" ? "Selected schools" : (key === "q" ? "Search" : pretty(key)) + " · " + value}
              <X size={13} aria-hidden /></Link>)}
            <Link className="text-primary hover:underline" href={clear}>Clear filters</Link>
          </div>}
        </form>
      </CardContent></Card>
      {stats === null && <p role="status" className="text-sm text-muted-foreground">Student and employee counts are temporarily unavailable.</p>}
      {catalog.items.length ? <Card className="school-results">
        <SchoolSelection key={from} from={from} demo={demo}>
          <table className="school-table">
            <thead><tr>
              {!demo && <th scope="col"><span className="sr-only">Select</span></th>}
              {["School", "Status", "Owner & contact", "Subscription", "Network", "Details"].map((heading) =>
                <th scope="col" key={heading}>{heading}</th>)}
            </tr></thead>
            <tbody>{catalog.items.map((school) => {
              const usage = stats?.find((row) => row.school_id === school.id);
              const path = "/admin/schools/" + school.id;
              const url = (route: string) => schoolLink(path + (route ? "/" + route : ""), from);
              return <tr key={school.id}>
                {!demo && <td className="school-check"><input type="checkbox" name="school" value={school.id} aria-label={"Select " + school.name} /></td>}
                <th scope="row"><div className="flex items-center gap-3">
                  {usage?.logo ?
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={"/api/public/website-media/" + school.id + "/" + usage.logo} width={36} height={36} loading="lazy" alt="" className="size-9 shrink-0 rounded-lg object-contain" /> :
                    <span className="school-monogram" aria-hidden>{school.name.slice(0,2).toUpperCase()}</span>}
                  <div><Link href={url(view ?? "")} prefetch={false}>{school.name}</Link>
                    <small>{[school.code, school.city].filter(Boolean).join(" · ")}</small>
                    {school.demo_expires_at && <small>Demo review {formatBillingDate(school.demo_expires_at)}</small>}
                  </div>
                </div></th>
                <td data-label="Status"><Badge variant={school.status === "ACTIVE" ? "success" : school.status === "SUSPENDED" ? "destructive" : "outline"}>{pretty(school.status)}</Badge></td>
                <td data-label="Owner"><div>{school.owner ?? "Unassigned"}<small>{school.email ?? school.phone ?? "—"}</small></div></td>
                <td data-label="Subscription"><div>{school.plan ?? "Unassigned"}<small>{school.subscription && pretty(school.subscription)}{school.renewal && " · " + formatBillingDate(school.renewal)}</small></div></td>
                <td data-label="Network"><div>{school.branches} {school.branches === 1 ? "branch" : "branches"}
                  {usage && <small>{usage.students} students · {usage.employees} staff</small>}</div></td>
                <td data-label="Details"><details><summary>Manage<span className="sr-only"> {school.name}</span></summary>
                  <div className="school-row-menu">
                    <small>{[school.city, school.district, school.state].filter(Boolean).join(", ") || "No location"}</small>
                    <small>Board · {school.board ?? "—"}</small><small>Registered · {formatBillingDate(school.created_at)}</small>
                    <small>Partner · {school.partner ?? "—"}</small>
                    {sections.filter(({route}) => ["","onboarding","profile","accounts","branches","subscription","modules","activity","lifecycle"].includes(route)).map(({route,label}) =>
                      <Link key={route} prefetch={false} href={url(route)}>{label}</Link>)}
                  </div></details></td>
              </tr>;
            })}</tbody>
          </table>
        </SchoolSelection>
      </Card> : <Card className="school-empty">
        <p>{catalog.page ? "This page is empty." : applied.length ? "No schools match these filters." : "No schools in this directory yet."}</p>
        {catalog.page > 0 ? <Link href={pageLink(0)}>Return to first page</Link> : applied.length ? <Link href={clear}>Clear filters</Link> :
          canCreate.allowed && <Link href={schoolLink("/admin/schools/new",from)}>Add a school</Link>}
      </Card>}
      <nav aria-label="School directory pages" className="school-pages">
        <span>{!!catalog.items.length && (catalog.page * catalog.size + 1) + "–" + (catalog.page * catalog.size + catalog.items.length) + " of "}{catalog.total.toLocaleString("en-IN")} schools</span>
        {canExport.allowed && catalog.total > 5000 && <span>CSV includes the first 5,000 matching schools.</span>}
        {catalog.page > 0 && <Link className="text-primary hover:underline" href={pageLink(catalog.page - 1)}>Previous</Link>}
        {(catalog.page + 1) * catalog.size < catalog.total && catalog.page < 10000 && <Link className="text-primary hover:underline" href={pageLink(catalog.page + 1)}>Next</Link>}
      </nav>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    if (error instanceof PlatformReportingError && error.status === 400) return <PageContainer>
      <p role="alert" className="mb-3 text-sm text-destructive">{error.message}</p>
      <Link className="text-primary hover:underline" href={values.demo === "only" ? "/admin/schools?demo=only" : "/admin/schools"}>Reset filters</Link>
    </PageContainer>;
    throw error;
  }
}
