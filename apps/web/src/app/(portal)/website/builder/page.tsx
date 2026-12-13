import { SchoolPortalBuilderView } from "@/features/website-builder/BuilderRouteView";

export const dynamic = "force-dynamic";

export default function WebsiteBuilderPage() {
  return <SchoolPortalBuilderView basePath="/website" />;
}
