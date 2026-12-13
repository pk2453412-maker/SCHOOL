import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { DomainConnectForm } from "./domain-connect-form";

export const dynamic = "force-dynamic";

export default async function ConnectSchoolDomainPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Connect a domain" description="Enter a customer-owned hostname and follow server-generated DNS instructions." />
      <Card>
        <CardHeader><CardTitle>Connection progress</CardTitle></CardHeader>
        <CardContent>
          <ol className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
            {["Enter domain","Generate TXT challenge","Verify ownership","Check DNS","Provision SSL","Activate routing"].map((step, index) => (
              <li key={step} className="rounded-md border border-border p-3"><span className="mr-2 font-medium text-foreground">{index + 1}</span>{step}</li>
            ))}
          </ol>
          <DomainConnectForm />
        </CardContent>
      </Card>
    </PageContainer>
  );
}
