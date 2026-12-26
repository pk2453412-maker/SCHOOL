import { schoolLink } from "./school-links";
import Link from "next/link";
import { AccessDeniedState, Button, Card, Input, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getSchoolNetworkAccounts } from "@/server/platform/company-school-insights.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";
import { parseBillingPage } from "./billing-format";

export async function SchoolAccountDirectory({ administrators = false, searchParams }: {
  administrators?: boolean; searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = Math.min(10000, parseBillingPage(query.page));
  const title = administrators ? "School administrators" : "School owners";
  try {
    const accounts = await getSchoolNetworkAccounts(actor, administrators, search, page);
    const total = accounts[0]?.total ?? 0n;
    const href = (next: number) => "?" + new URLSearchParams({ q: search, page: String(next) });
    const from = "/admin/schools/" + (administrators ? "administrators" : "owners") + href(page);
    return <PageContainer className="space-y-5">
      <PageHeader title={title} description="Active school account assignments across the school network." />
      <nav className="school-tabs" aria-label="Account type">
        <Link href={"/admin/schools/owners" + href(0)} aria-current={!administrators ? "page" : undefined}>Owners</Link>
        <Link href={"/admin/schools/administrators" + href(0)} aria-current={administrators ? "page" : undefined}>Administrators</Link>
      </nav>
      <form className="school-quick" key={from}>
        <label className="grid gap-1 text-xs font-medium">Find an account<Input name="q" maxLength={100} defaultValue={search} placeholder="Name, email or school code" /></label>
        <Button type="submit" size="sm">Search</Button>
        {search && <Button asChild variant="outline"><Link href={"/admin/schools/" + (administrators ? "administrators" : "owners")}>Clear search</Link></Button>}
      </form>
      <Card className="school-results">
        {accounts.length ? <table className="school-table">
          <thead className="border-b border-border text-xs"><tr>{["Name", "School", "Code", "Role", "Scope"].map((label) => <th className="px-3 py-2" key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">{accounts.map((row) => <tr key={row.assignment_id}>
            <th scope="row">{row.member_name}</th>
            <td data-label="School"><Link href={schoolLink("/admin/schools/" + row.school_id + "/accounts", from)} className="text-primary hover:underline">{row.school}</Link></td>
            <td data-label="Code">{row.code}</td><td data-label="Role">{row.role_key.replaceAll("_", " ")}</td><td data-label="Scope">{row.scope_label}</td>
          </tr>)}</tbody>
        </table> : <p className="school-empty">No active assignments match this search.</p>}
      </Card>
      <nav className="school-pages" aria-label="School account pages">
        {accounts.length > 0 && <span>{total.toLocaleString("en-IN")} active assignments</span>}
        {page > 0 && <Link href={href(page - 1)}>Previous</Link>}
        {page < 10000 && BigInt((page + 1) * 30) < total && <Link href={href(page + 1)}>Next</Link>}
      </nav>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
