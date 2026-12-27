import { ArrowUpRight, School, Search } from "lucide-react";
import Link from "next/link";
import { z } from "zod";
import {
  AccessDeniedState,
  Button,
  Card,
  CardContent,
  Input,
  NativeSelect,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  listAttributedPartnerSchools,
  partnerSchoolStatuses,
} from "@/server/marketing/sales-partner-schools.service";
import { formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

const labels = {
  TRIALING: "Trial",
  ACTIVE: "Active",
  PENDING_PAYMENT: "Payment pending",
  RENEWING: "Upcoming renewal",
  EXPIRED: "Expired",
  SUSPENDED: "Suspended",
};
export default async function PartnerSchoolsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const status = z.enum(partnerSchoolStatuses).safeParse(query.status).data;
  const result = await listAttributedPartnerSchools(actor, {
    q,
    status,
    page: Math.min(10000, parseBillingPage(query.page)),
  });
  const href = (page: number) =>
    "?" + new URLSearchParams({ q, status: status ?? "", page: String(page) });
  return (
    <PageContainer className="sp-schools space-y-5">
      <PageHeader
        title="My schools"
        description="School onboarding, subscriptions and renewals attributed to your partner account."
      />
      <form className="sp-toolbar partner-panel">
        <label className="grid flex-1 gap-1 text-sm">
          Find a school
          <span className="sp-search">
            <Search size={17} aria-hidden />
            <Input name="q" defaultValue={q} maxLength={100} placeholder="School name or code" />
          </span>
        </label>
        <label className="grid gap-1 text-sm">
          Status
          <NativeSelect name="status" defaultValue={status ?? ""}>
            <option value="">All schools</option>
            {partnerSchoolStatuses.map((key) => (
              <option key={key} value={key}>
                {labels[key]}
              </option>
            ))}
          </NativeSelect>
        </label>
        <Button size="sm" type="submit">
          Apply
        </Button>
        {(q || status) && <Link href="/partner/schools">Clear</Link>}
      </form>
      <p className="partner-caption" role="status">
        {String(result.total)} {result.total === BigInt(1) ? "school" : "schools"}
      </p>
      {result.items.length ? (
        <div className="sp-school-grid">
          {result.items.map((school) => (
            <article key={school.school_id} className="partner-panel sp-school">
              <div className="sp-identity">
                <span className="sp-symbol">
                  <School size={20} aria-hidden />
                </span>
                <span
                  className="sp-status"
                  data-status={
                    school.lifecycle === "SUSPENDED" ? "SUSPENDED" : school.subscription_status
                  }
                >
                  {school.lifecycle === "SUSPENDED"
                    ? "Suspended"
                    : (school.subscription_status ?? "Subscription pending")
                        .replaceAll("_", " ")
                        .toLowerCase()}
                </span>
              </div>
              <h2>
                <Link href={`/partner/schools/${school.school_id}`} className="sp-school-link">
                  {school.school_name}
                  <ArrowUpRight size={17} aria-hidden />
                </Link>
              </h2>
              <p className="partner-caption">
                {[school.school_code, school.location].filter(Boolean).join(" · ")}
              </p>
              <dl>
                <div>
                  <dt>Plan</dt>
                  <dd className="text-muted-foreground">{school.plan_name || "Pending"}</dd>
                </div>
                <div>
                  <dt>Attributed</dt>
                  <dd className="text-muted-foreground">
                    {formatBillingDate(school.attributed_at)}
                  </dd>
                </div>
                {school.renewal_at && (
                  <div>
                    <dt>Renewal</dt>
                    <dd className="text-muted-foreground">
                      {formatBillingDate(school.renewal_at)}
                    </dd>
                  </div>
                )}
              </dl>
            </article>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="space-y-2">
            <p>No attributed schools match this view.</p>
            <Link className="text-primary text-sm hover:underline" href="/partner/onboarding">
              Review school onboarding
            </Link>
          </CardContent>
        </Card>
      )}
      <nav aria-label="My schools pages" className="text-primary flex gap-4 text-sm">
        {result.page > 0 && <Link href={href(result.page - 1)}>Previous</Link>}
        {BigInt((result.page + 1) * result.size) < result.total && (
          <Link href={href(result.page + 1)}>Next</Link>
        )}
      </nav>
    </PageContainer>
  );
}
