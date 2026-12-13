import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";

export default function PrivacyPolicyPage() {
  return (
    <PageContainer className="max-w-4xl space-y-6 py-8">
      <PageHeader
        title="Privacy & Child Safeguarding Notice"
        description="Data stewardship, multi-tenant isolation, and student privacy commitments for Arclivo School Cloud."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Data Controller & Processor Separation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Each participating school operates as the data fiduciary/controller for its student, guardian,
            employee, financial, and academic records. Arclivo acts strictly as a tenant-isolated
            technology processor under configured school instructions.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">2. Children&apos;s Privacy & Verified Guardianship</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <ul className="list-disc space-y-1 pl-5">
            <li>Student accounts are provisioned exclusively through school-issued invitations; unrestricted minor self-signup is disabled.</li>
            <li>Parent portal and mobile access require school-verified guardian links; matching surnames or phone numbers never auto-link children.</li>
            <li>Public school websites never expose student directories, attendance, private results, or employee salary data.</li>
            <li>No third-party behavioral advertising trackers or continuous student device location tracking are included.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">3. Device Permissions, Diagnostics & Retention</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Mobile camera, photo selection, and document permissions are requested only when uploading
            assignments, supporting documents, or scanning approved library/gate passes. Diagnostics redact
            passwords, tokens, student marks, and financial card/UPI details. Schools manage document
            retention schedules in accordance with applicable Indian educational and DPDP legal obligations.
          </p>
          <p className="pt-2">
            <Link href="/" className="text-primary underline">Return to Arclivo School Cloud</Link>
            {" · "}
            <Link href="/terms" className="text-primary underline">Terms of Service</Link>
          </p>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
