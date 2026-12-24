"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button, Input, NativeSelect } from "@arclivo/ui";

export function SchoolDemoForm() {
  const router = useRouter();
  const key = useRef("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!key.current) key.current = crypto.randomUUID();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true); setError("");
    try {
      const response = await fetch("/api/platform/schools/demo", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, key: key.current }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || typeof result?.data?.schoolId !== "string") {
        setError(result?.error?.message ?? "The demo school could not be created.");
        return;
      }
      router.push("/admin/schools/" + result.data.schoolId + "/onboarding");
      router.refresh();
    } catch {
      setError("The demo response was interrupted. Retry with the same details.");
    } finally { setPending(false); }
  }
  return <form className="grid gap-4" onSubmit={submit}>
    <label className="grid gap-1 text-sm">Sample school type<NativeSelect name="schoolType">
      <option value="PRIVATE">Private</option><option value="PUBLIC">Public</option><option value="INTERNATIONAL">International</option>
    </NativeSelect></label>
    <label className="grid gap-1 text-sm">Fictional dataset<NativeSelect name="dataset" defaultValue="school-roster">
      <option value="school-roster">Sample student and employee roster</option><option value="empty">School structure only</option>
    </NativeSelect></label>
    <label className="grid gap-1 text-sm">Review demo after this many days<Input type="number" min={1} max={90} name="days" defaultValue={14} required /></label>
    <Button type="submit" loading={pending} className="w-fit">Create demo school</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </form>;
}
