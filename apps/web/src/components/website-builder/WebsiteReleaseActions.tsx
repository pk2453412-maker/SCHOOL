"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, InlineAlert } from "@arclivo/ui";

export function WebsiteReleaseActions({
  endpoint,
  latestDraftReleaseId,
}: {
  endpoint: string;
  latestDraftReleaseId: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ variant: "success" | "destructive"; text: string } | null>(
    null,
  );

  async function handleCreateDraft() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: `Release ${new Date().toISOString().slice(0, 16)}` }),
      });
      const json = (await response.json()) as {
        data?: { id?: string; version?: number };
        error?: { message?: string };
      };
      if (!response.ok) {
        setMessage({
          variant: "destructive",
          text: json.error?.message ?? "Failed to create draft snapshot.",
        });
        return;
      }
      setMessage({
        variant: "success",
        text: `Created immutable draft release v${json.data?.version ?? "?"}.`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishLatestDraft() {
    if (!latestDraftReleaseId) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publish: true, releaseId: latestDraftReleaseId }),
      });
      const json = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setMessage({
          variant: "destructive",
          text: json.error?.message ?? "Unable to publish release.",
        });
        return;
      }
      setMessage({
        variant: "success",
        text: "Published release is now active and tenant cache invalidated.",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={handleCreateDraft}>
          Create Immutable Draft Snapshot
        </Button>
        {latestDraftReleaseId ? (
          <Button type="button" variant="primary" disabled={busy} onClick={handlePublishLatestDraft}>
            Publish Latest Draft Release
          </Button>
        ) : null}
      </div>
      {message ? (
        <InlineAlert variant={message.variant} title={message.text} />
      ) : null}
    </div>
  );
}
