import { SchoolWebsitePagesView } from "@/features/portal/website-views";

export const dynamic = "force-dynamic";

export default function SchoolWebsitePagesPage() {
  return <SchoolWebsitePagesView basePath="/website" />;
}
