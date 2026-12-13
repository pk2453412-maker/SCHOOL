import { notFound } from "next/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { runThreeSchoolCommunicationSimulation } from "@/server/communication/demo-seed";

export const dynamic = "force-dynamic";

export default async function DevCommunicationPlaygroundPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const sim = await runThreeSchoolCommunicationSimulation();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Phase 25 Communication Sandbox Simulator"
        description="Development-only 3-school verification harness (blocked in production)."
      />
      <InlineAlert variant="warning">
        Simulated environment: live external WhatsApp, SMTP, and SMS deliveries are disabled by default.
      </InlineAlert>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="text-sm">Schools Simulated</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{sim.schoolsSimulated}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Multilingual EN/HI Templates</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{sim.builtInTemplatesLoaded}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Guardian Multi-Child Check</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Badge>{sim.announcementDeduplicated ? "Announcement Deduped" : "Failed"}</Badge>
            <Badge>{sim.feeRemindersPreservedForSiblings ? "Fee Contexts Split" : "Failed"}</Badge>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
