import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";

export default function TermsOfServicePage() {
  return (
    <PageContainer className="max-w-4xl space-y-6 py-8">
      <PageHeader
        title="Platform Terms of Service"
        description="Authorized institutional usage, billing boundaries, and acceptable-use requirements for Arclivo School Cloud."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Authorized Institutional Access</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Access to school workspaces, mobile companion features, financial ledgers, and academic workflows
            is restricted to provisioned members holding active school roles. Client-side modifications do not
            confer authorization; every API mutation is verified server-side.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">2. Financial & Record Integrity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Fee payment receipts are issued solely upon verified gateway settlement and double-entry ledger
            posting. Historical academic and accounting records are preserved during subscription transitions
            and cannot be retroactively altered outside audited workflows.
          </p>
          <p className="pt-2">
            <Link href="/" className="text-primary underline">Return to Arclivo School Cloud</Link>
            {" · "}
            <Link href="/privacy-policy" className="text-primary underline">Privacy Policy</Link>
          </p>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
