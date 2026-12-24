"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, NativeSelect } from "@arclivo/ui";

export function CompanyAnnouncementForm({ id, audienceType = "COMPANY_ADMIN" }: { id?: string; audienceType?: "COMPANY_ADMIN" | "SALES_PARTNER" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/platform/company/announcements", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(
          id ? { mode: "publish", id } : { mode: "draft", ...Object.fromEntries(new FormData(form)) },
        ),
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error?.message ?? "Unable to save the announcement."); return; }
      form.reset();
      if (!id) router.push("/admin/announcements");
      router.refresh();
    } catch {
      setError("The announcement service is unavailable.");
    } finally { setBusy(false); }
  }
  const form = <form onSubmit={save} className="grid max-w-2xl gap-3">
    {!id && <>
      <label className="grid gap-1 text-sm font-medium">Title<Input name="title" minLength={3} maxLength={200} required /></label>
      <label className="grid gap-1 text-sm font-medium">Message<textarea name="body" required minLength={10} maxLength={20000} className="min-h-28 rounded-md border border-border bg-background p-3 text-sm" /></label>
      <label className="grid gap-1 text-sm font-medium">Priority<NativeSelect name="priority"><option value="NORMAL">Normal</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></NativeSelect></label>
      <label className="grid gap-1 text-sm font-medium">Audience<NativeSelect name="audienceType" defaultValue="COMPANY_ADMIN"><option value="COMPANY_ADMIN">Company Admins</option><option value="SALES_PARTNER">Sales Partners</option></NativeSelect></label>
    </>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" size={id ? "sm" : "default"} loading={busy}>{id ? `Publish to ${audienceType === "SALES_PARTNER" ? "Sales Partners" : "company Admins"}` : "Save draft"}</Button>
  </form>;
  return id ? form : <Card id="new-announcement" className="scroll-mt-20"><CardHeader><CardTitle>New announcement</CardTitle></CardHeader><CardContent>{form}</CardContent></Card>;
}
