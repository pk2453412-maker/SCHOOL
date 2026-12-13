import { PageContainer, PageHeader } from "@arclivo/ui";
import { ThemePreview } from "./theme-preview";

export default function ThemeShowcasePage() {
  return (
    <PageContainer>
      <PageHeader
        title="Themes and design tokens"
        description="Light, dark and system preference controls plus the semantic color, type, spacing, motion, layout and chart tokens."
      />
      <ThemePreview />
    </PageContainer>
  );
}
