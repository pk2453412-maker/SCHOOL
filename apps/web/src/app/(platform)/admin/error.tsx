"use client";

import { ErrorState, PageContainer } from "@arclivo/ui";

export default function PlatformAdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageContainer>
      <ErrorState
        title="Platform data is temporarily unavailable"
        description="The request could not be completed. Retry, or contact a platform administrator if the issue continues."
        onRetry={reset}
      />
    </PageContainer>
  );
}
