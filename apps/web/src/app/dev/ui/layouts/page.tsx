import { PageContainer, PageHeader } from "@arclivo/ui";
import { LayoutPreview } from "./layout-preview";

export default function LayoutsShowcasePage() {
  return (
    <PageContainer>
      <PageHeader
        title="Page layouts"
        description="Common templates preserve a consistent information hierarchy across future ERP modules."
      />
      <LayoutPreview />
    </PageContainer>
  );
}
