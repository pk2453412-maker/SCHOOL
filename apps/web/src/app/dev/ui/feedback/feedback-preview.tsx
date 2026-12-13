"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  AccessDeniedState,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DashboardSkeleton,
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingState,
  MaintenanceState,
  NotFoundState,
  PageSkeleton,
  RetryState,
  TableSkeleton,
} from "@arclivo/ui";

export function FeedbackPreview() {
  const [retryCount, setRetryCount] = useState(0);

  const showPromiseToast = () => {
    const request = new Promise<void>((resolve) => {
      window.setTimeout(resolve, 750);
    });
    toast.promise(request, {
      loading: "Processing a sample request…",
      success: "Sample request completed",
      error: "Sample request failed",
    });
  };

  const showLoadingToast = () => {
    const toastId = toast.loading("Loading a sample operation…");
    window.setTimeout(() => toast.dismiss(toastId), 900);
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Toast feedback</CardTitle>
          <p className="text-xs leading-5 text-muted-foreground">Each action demonstrates feedback only; no request is sent or data persisted.</p>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button onClick={() => toast.success("Preferences saved", { description: "Sample success feedback." })}>Success</Button>
          <Button variant="destructive" onClick={() => toast.error("Unable to complete preview", { description: "This is a fictional error message." })}>Error</Button>
          <Button variant="outline" onClick={() => toast.warning("Review this sample", { description: "No action is required." })}>Warning</Button>
          <Button variant="secondary" onClick={() => toast.info("Information", { description: "Additional context can be included." })}>Information</Button>
          <Button variant="outline" onClick={showLoadingToast}>Loading</Button>
          <Button variant="outline" onClick={showPromiseToast}>Promise feedback</Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Inline alerts</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <InlineAlert variant="success" title="Saved">Your sample preferences have been saved locally for this preview.</InlineAlert>
            <InlineAlert variant="info" title="Information">Additional detail is announced politely to assistive technology.</InlineAlert>
            <InlineAlert variant="warning" title="Review required">Check the sample configuration before continuing.</InlineAlert>
            <InlineAlert variant="destructive" title="Action unavailable">The demonstration is offline and does not change real data.</InlineAlert>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Empty and error states</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <EmptyState
              title="No sample records"
              description="Use a clear next step instead of leaving the user with an unexplained blank panel."
              action={<Button size="sm" onClick={() => toast.info("No sample records are available to add.")}>Add sample record</Button>}
            />
            <ErrorState
              title="Sample records unavailable"
              description={`Retry interaction count: ${retryCount}. No network request is made.`}
              onRetry={() => setRetryCount((count) => count + 1)}
            />
            <RetryState onRetry={() => setRetryCount((count) => count + 1)}>
              Retry count: {retryCount}. The control demonstrates a real local state update only.
            </RetryState>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Loading states</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <LoadingState label="Loading sample content" />
            <TableSkeleton rows={3} columns={4} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Page and dashboard skeletons</CardTitle></CardHeader>
          <CardContent className="space-y-6">
            <PageSkeleton />
            <DashboardSkeleton />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Access and availability states</CardTitle></CardHeader>
          <CardContent className="grid gap-4 lg:grid-cols-2">
            <AccessDeniedState />
            <NotFoundState />
            <MaintenanceState message="This sample service is intentionally not connected to a backend." />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
