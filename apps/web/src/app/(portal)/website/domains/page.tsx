import { SchoolDomainsPortalView } from "@/features/portal/domains-view";

export const dynamic = "force-dynamic";

export default async function WebsiteDomainsPage() {
  return <SchoolDomainsPortalView basePath="/website" wrapWithWebsiteShell={true} />;
}
