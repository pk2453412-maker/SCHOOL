import Link from "next/link";
import { Button, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";

export const dynamic = "force-static";

export default function PartnerOfflinePage() {
  return <PageContainer width="content" className="py-10">
    <Card><CardContent className="space-y-4 p-6 sm:p-8">
      <PageHeader title="You’re offline" description="Your Sales Partner data stays private and is not stored for offline access. Reconnect to continue." />
      <Button asChild><Link href="/partner/dashboard">Try again</Link></Button>
    </CardContent></Card>
  </PageContainer>;
}
