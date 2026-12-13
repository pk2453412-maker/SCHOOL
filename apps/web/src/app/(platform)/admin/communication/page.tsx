import {
  AccessDeniedState,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { CommunicationServiceError } from "@/server/communication/communication-auth";
import { getPlatformCommunicationOverview } from "@/server/communication/inbox-announcements.service";

export const dynamic = "force-dynamic";

export default async function PlatformCommunicationPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  const render = await (async () => {
    try {
      const overview = await getPlatformCommunicationOverview(actor);
      return function renderView() { return (
        <PageContainer className="space-y-5">
          <PageHeader
            title="Platform Communication Health"
            description="Aggregated tenant provider readiness, channel message counts, and webhook verification telemetry."
          />
          <InlineAlert variant="info">{overview.privacyGuarantee}</InlineAlert>
          <div className="grid gap-3 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Active Schools</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{overview.schoolsCount}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Invalid Webhook Attempts</CardTitle>
              </CardHeader>
              <CardContent>
                <Badge variant={overview.invalidWebhookAttempts > 0 ? "destructive" : "secondary"}>
                  {overview.invalidWebhookAttempts} rejected
                </Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Provider Groups</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{overview.providerHealthSummary.length}</p>
              </CardContent>
            </Card>
          </div>
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof CommunicationServiceError && error.status === 403) {
        return function renderView() { return <AccessDeniedState />; };
      }
      throw error;
    }
  })();
  return render();
}
