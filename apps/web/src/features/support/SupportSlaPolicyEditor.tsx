"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@arclivo/ui";

export interface SupportSlaPolicyView {
  id: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "CRITICAL";
  firstResponseMinutes: number;
  resolutionMinutes: number;
  businessTimezone: string;
  isActive: boolean;
}

const names: Record<SupportSlaPolicyView["priority"], string> = {
  LOW: "Low",
  MEDIUM: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
  CRITICAL: "Critical",
};

function duration(minutes: number) {
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours} hours ${remainingMinutes} minutes` : `${hours} hours`;
}

export function SupportSlaPolicyEditor({ policies }: { policies: SupportSlaPolicyView[] }) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [status, setStatus] = useState<{ priority: string; message: string; failed: boolean } | null>(null);

  async function save(event: FormEvent<HTMLFormElement>, priority: SupportSlaPolicyView["priority"]) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(priority);
    setStatus(null);
    try {
      const response = await fetch("/api/v1/platform/support/sla-policies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priority,
          firstResponseMinutes: Number(data.get("firstResponseMinutes")),
          resolutionMinutes: Number(data.get("resolutionMinutes")),
          businessTimezone: String(data.get("businessTimezone") ?? ""),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setStatus({ priority, message: result?.error?.message ?? "Unable to save this policy.", failed: true });
        return;
      }
      setStatus({ priority, message: "SLA target saved for new tickets.", failed: false });
      router.refresh();
    } catch {
      setStatus({ priority, message: "The support settings service is unavailable.", failed: true });
    } finally {
      setPending(null);
    }
  }

  return <div className="grid gap-4 md:grid-cols-2">
    {policies.map((policy) => <Card key={policy.priority}>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div><CardTitle>{names[policy.priority]}</CardTitle><p className="mt-1 text-sm text-muted-foreground">{policy.isActive ? "Configured target" : "Proposed default"}</p></div>
        <span className="rounded-full border px-2 py-1 text-xs">{policy.priority}</span>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={(event) => save(event, policy.priority)}>
          <Label>First response target in minutes<Input name="firstResponseMinutes" type="number" min={1} max={43200} required defaultValue={policy.firstResponseMinutes} /></Label>
          <p className="-mt-3 text-xs text-muted-foreground">Current target: {duration(policy.firstResponseMinutes)}</p>
          <Label>Resolution target in minutes<Input name="resolutionMinutes" type="number" min={1} max={129600} required defaultValue={policy.resolutionMinutes} /></Label>
          <p className="-mt-3 text-xs text-muted-foreground">Current target: {duration(policy.resolutionMinutes)}</p>
          <Label>Policy timezone<Input name="businessTimezone" required maxLength={64} defaultValue={policy.businessTimezone} /></Label>
          {status?.priority === policy.priority ? <p role={status.failed ? "alert" : "status"} className={`text-sm ${status.failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-300"}`}>{status.message}</p> : null}
          <Button type="submit" loading={pending === policy.priority}>Save {names[policy.priority]} targets</Button>
        </form>
      </CardContent>
    </Card>)}
  </div>;
}
