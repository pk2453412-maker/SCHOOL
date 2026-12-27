import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { parseBillingPage } from "@/features/platform/billing-format";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { companyTransaction } from "@/server/platform/company-access";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";

export async function LoginHistory({ searchParams, system = false }: { system?: boolean; searchParams: Promise<{ page?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const page = parseBillingPage((await searchParams).page);
  const rows = await companyTransaction(actor, system ? "platform.security.monitor" : "platform.schools.view", (tx) => tx.$queryRaw<Array<{
      id: string; started_at: Date; authentication_level: string; state: string; last_activity: Date; total: bigint;
    }>>`SELECT * FROM public.company_login_history(${page * 25}::int, 25)`).catch(error => {
      if (error instanceof PlatformReportingError && error.status === 403) return null;
      throw error;
    });
    if (!rows) return <AccessDeniedState />;
    const date = (value: Date) => value.toISOString().slice(0, 19).replace("T", " ");
    return <PageContainer className="space-y-4">
      <PageHeader title="Login activity" description="Successful sign-ins for your company account. Dates are in UTC." />
      <Card><CardContent className="overflow-x-auto">
        {rows.length ? <table aria-label="Login activity in UTC" className="w-full min-w-[37rem] text-left text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground"><tr>{["Signed in", "Last activity", "Authentication", "Session status"].map((value) => <th className="p-3" key={value} scope="col">{value}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">{rows.map((item) => <tr key={item.id}>
            <td className="p-3">{date(item.started_at)}</td><td className="p-3">{date(item.last_activity)}</td>
            <td className="p-3">{item.authentication_level.replaceAll("_", " ")}</td>
            <td className="p-3"><Badge variant={item.state === "Active" ? "success" : "outline"}>{item.state}</Badge></td>
          </tr>)}</tbody>
        </table> : <p className="text-sm text-muted-foreground">No sign-ins on this page.</p>}
      </CardContent></Card>
      <nav aria-label="Login activity pages" className="flex gap-4 text-sm text-primary">
        {page > 0 && <Link href={"?page=" + (page - 1)}>Previous</Link>}
        {BigInt((page + 1) * 25) < (rows[0]?.total ?? 0n) && <Link href={"?page=" + (page + 1)}>Next</Link>}
      </nav>
    </PageContainer>;
}
