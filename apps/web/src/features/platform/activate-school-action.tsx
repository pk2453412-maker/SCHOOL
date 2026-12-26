"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@arclivo/ui";

export function ActivateSchoolAction({ schoolId, name, trial }: { schoolId: string; name: string; trial: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function activate() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/platform/schools/${schoolId}/activate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: "Completed school provisioning" }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.data) {
        setError(body?.error?.message ?? "School activation failed.");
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
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm">{trial ? "Start trial access for " : "Activate access for "}<strong>{name}</strong>?</p>
          <Button type="button" variant="outline" disabled={pending} onClick={() => { setError(null); setConfirming(false); }}>
            Cancel
          </Button>
          <Button type="button" disabled={pending} onClick={activate}>
            {pending ? "Activating…" : trial ? "Confirm trial" : "Confirm activation"}
          </Button>
        </div>
      ) : (
        <Button type="button" onClick={() => setConfirming(true)}>
          {trial ? "Start trial" : "Activate school"}
        </Button>
      )}
      {error ? <p role="alert" className="max-w-sm text-right text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
