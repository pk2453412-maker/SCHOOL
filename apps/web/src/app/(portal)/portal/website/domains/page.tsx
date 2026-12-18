import { SchoolDomainsPortalView } from "@/features/portal/domains-view";

export const dynamic = "force-dynamic";

export default async function PortalWebsiteDomainsPage() {
  return <SchoolDomainsPortalView basePath="/portal/website" wrapWithWebsiteShell={true} />;
}
