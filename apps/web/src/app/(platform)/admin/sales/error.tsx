"use client";

import { ErrorState, PageContainer } from "@arclivo/ui";

export default function SalesWorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageContainer>
      <ErrorState
        title="Unable to load Sales Workspace"
        description="Something went wrong while loading this sales view. Please retry or return to the sales dashboard."
        onRetry={reset}
      />
    </PageContainer>
  );
}
