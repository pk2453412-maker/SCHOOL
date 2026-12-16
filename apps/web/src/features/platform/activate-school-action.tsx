"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@arclivo/ui";

export function ActivateSchoolAction({ schoolId }: { schoolId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function activate() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/platform/schools/${schoolId}/activate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: "Completed school provisioning" }),
      });
      const body = await response.json() as { message?: string; error?: string };
      if (!response.ok) {
        setError(body.message ?? body.error ?? "School activation failed.");
        return;
      }
      setConfirming(false);
      router.refresh();
    } catch {
      setError("The activation service could not be reached.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {confirming ? (
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={pending} onClick={activate}>
            {pending ? "Activating…" : "Confirm activation"}
          </Button>
        </div>
      ) : (
        <Button type="button" onClick={() => setConfirming(true)}>
          Activate school
        </Button>
      )}
      {error ? <p role="alert" className="max-w-sm text-right text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
