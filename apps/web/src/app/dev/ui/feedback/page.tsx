import { PageContainer, PageHeader } from "@arclivo/ui";
import { FeedbackPreview } from "./feedback-preview";

export default function FeedbackShowcasePage() {
  return (
    <PageContainer>
      <PageHeader
        title="Feedback states"
        description="Accessible alerts, toasts, loading, empty, retry, error, access-denied and maintenance presentations."
      />
      <FeedbackPreview />
    </PageContainer>
  );
}
