"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@arclivo/ui";

type ApplyPlanResponse = {
  data?: { enabledFeatureKeys?: string[]; planCode?: string; clearedOverrideCount?: number };
  error?: { message?: string };
};

export function ApplyPlanFeaturesAction({ schoolId }: { schoolId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function applyPlanFeatures() {
    setPending(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch(`/api/platform/schools/${schoolId}/features/apply-plan`, {
        method: "POST",
        credentials: "same-origin",
      });
      const body = await response.json() as ApplyPlanResponse;
      if (!response.ok || !body.data) {
        setError(body.error?.message ?? "Could not apply the included subscription modules.");
        return;
      }
      setMessage(`${body.data.enabledFeatureKeys?.length ?? 0} included modules are active under ${body.data.planCode}.`);
      router.refresh();
    } catch {
      setError("The module configuration service could not be reached.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" disabled={pending} onClick={applyPlanFeatures}>
        {pending ? "Applying plan modules…" : "Apply included plan modules"}
      </Button>
      {message ? <p role="status" className="text-xs text-muted-foreground">{message}</p> : null}
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
