import { PageContainer, PageHeader } from "@arclivo/ui";
import { ComponentsPreview } from "./components-preview";

export default function ComponentsShowcasePage() {
  return (
    <PageContainer>
      <PageHeader
        title="Component primitives"
        description="Shared controls, overlays, navigation and feedback. All interactions on this page are isolated demonstration behavior."
      />
      <ComponentsPreview />
    </PageContainer>
  );
}
