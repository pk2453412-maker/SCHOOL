import Link from "next/link";
import { Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { PartnerApplicationForm } from "@/features/sales/partner-application-form";

export default async function PartnerApplyPage({ searchParams }: { searchParams: Promise<{ ref?: string | string[] }> }) {
  const params = await searchParams;
  const referralCode = typeof params.ref === "string" && /^[A-Za-z0-9-]{4,24}$/.test(params.ref) ? params.ref : undefined;
  return <PageContainer width="content" className="space-y-4 py-8">
    <PageHeader title="Apply to become an Arclivo Sales Partner" description="Submit your contact and territory information for review." />
    <Card><CardContent><PartnerApplicationForm referralCode={referralCode} /></CardContent></Card>
    <Link href="/partner/sign-in" className="text-sm text-primary hover:underline">Sales Partner sign-in</Link>
  </PageContainer>;
}
