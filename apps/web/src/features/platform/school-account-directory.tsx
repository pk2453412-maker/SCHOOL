import Link from "next/link";
import { AccessDeniedState, Button, Card, CardContent, Input, PageContainer, PageHeader } from "@arclivo/ui";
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
    return <PageContainer className="space-y-4">
      <PageHeader title={title} description="Active school account assignments across the school network." />
      <form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-medium">Find an account<Input name="q" maxLength={100} defaultValue={search} placeholder="Name, email or school code" /></label>
        <Button type="submit" size="sm">Search</Button>
      </form>
      <Card><CardContent className="overflow-x-auto">
        {accounts.length ? <table className="w-full min-w-[31rem] text-left text-sm">
          <thead className="border-b border-border text-xs"><tr>{["Name", "School", "Code", "Role", "Scope"].map((label) => <th className="px-3 py-2" key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">{accounts.map((row) => <tr key={row.assignment_id}>
            <td className="px-3 py-2">{row.member_name}</td>
            <td className="px-3 py-2"><Link href={"/admin/schools/" + row.school_id + "/accounts"} className="text-primary hover:underline">{row.school}</Link></td>
            <td className="px-3 py-2">{row.code}</td><td className="px-3 py-2">{row.role_key.replaceAll("_", " ")}</td><td className="px-3 py-2">{row.scope_label}</td>
          </tr>)}</tbody>
        </table> : <p className="text-sm text-muted-foreground">No active assignments match this search.</p>}
      </CardContent></Card>
      <nav className="flex gap-4 text-sm text-primary" aria-label="School account pages">
        {page > 0 && <Link href={href(page - 1)}>Previous</Link>}
        {BigInt((page + 1) * 30) < total && <Link href={href(page + 1)}>Next</Link>}
      </nav>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
