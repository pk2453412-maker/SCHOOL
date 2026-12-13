import { SchoolPortalBuilderView } from "@/features/website-builder/BuilderRouteView";

export const dynamic = "force-dynamic";

export default function PortalWebsiteBuilderPage() {
  return <SchoolPortalBuilderView basePath="/portal/website" />;
}
