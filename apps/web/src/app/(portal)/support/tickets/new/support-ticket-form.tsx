"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, InlineAlert } from "@arclivo/ui";

export function SupportTicketForm() {
  const [categories, setCategories] = useState<Array<{ id:string; name:string; description:string|null }>>([]);
  const [status, setStatus] = useState<string|null>(null);
  const [submitting,setSubmitting] = useState(false);
  useEffect(() => {
    fetch("/api/v1/school/support/categories")
      .then(async (response) => ({ response, payload: await response.json() }))
      .then(({ response,payload }) => {
        if (response.ok) setCategories(payload.data ?? []);
        else setStatus(payload.error?.message ?? "Categories could not be loaded.");
      })
      .catch(() => setStatus("Categories could not be loaded."));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setStatus(null);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const attachments = form.getAll("attachments").filter((value): value is File => value instanceof File && value.size > 0);
    try {
      const response = await fetch("/api/v1/school/support/tickets", {
        method:"POST",
        headers:{ "Content-Type":"application/json" },
        body:JSON.stringify({
          categoryId: form.get("categoryId"),
          subject: form.get("subject"),
          description: form.get("description"),
          priority: form.get("priority"),
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const payload=await response.json();
      if (!response.ok) setStatus(payload.error?.message ?? "The ticket could not be created.");
      else {
        const uploaded: string[] = [];
        const failed: string[] = [];
        for (const file of attachments.slice(0, 5)) {
          const attachment = new FormData();
          attachment.set("file", file);
          try {
            const upload = await fetch(`/api/v1/school/support/tickets/${encodeURIComponent(payload.data.id)}/attachments`, { method: "POST", body: attachment });
            if (upload.ok) uploaded.push(file.name);
            else failed.push(file.name);
          } catch {
            failed.push(file.name);
          }
        }
        const omitted = Math.max(0, attachments.length - 5);
        const attachmentSummary = [
          uploaded.length ? `${uploaded.length} attachment${uploaded.length === 1 ? "" : "s"} uploaded` : "",
          failed.length ? `${failed.length} upload${failed.length === 1 ? "" : "s"} failed` : "",
          omitted ? `${omitted} file${omitted === 1 ? "" : "s"} not processed (limit 5)` : "",
        ].filter(Boolean).join("; ");
        setStatus(`Ticket ${payload.data.ticketNumber} was created.${attachmentSummary ? ` ${attachmentSummary}.` : ""}`);
        formElement.reset();
      }
    } catch {
      setStatus("The ticket could not be created.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      {status && <InlineAlert variant={status.includes("was created") && !status.includes("failed") && !status.includes("not processed") ? "success" : "warning"}>{status}</InlineAlert>}
      <label className="grid gap-1 text-sm font-medium">Subject<input name="subject" minLength={3} maxLength={200} required className="h-10 rounded-md border border-border bg-background px-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-medium">Category
        <select name="categoryId" required className="h-10 rounded-md border border-border bg-background px-3 font-normal">
          <option value="">Select category</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">Priority
        <select name="priority" className="h-10 rounded-md border border-border bg-background px-3 font-normal">
          <option>MEDIUM</option><option>LOW</option><option>HIGH</option><option>URGENT</option><option>CRITICAL</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">Description<textarea name="description" minLength={10} maxLength={20000} required rows={8} className="rounded-md border border-border bg-background p-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-medium">Screenshots or supporting documents<input name="attachments" type="file" multiple accept="image/png,image/jpeg,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="rounded-md border border-border bg-background p-2 text-sm font-normal" /><span className="text-xs font-normal text-muted-foreground">Up to five files are uploaded after the ticket is created. Each file is limited to 10 MB and checked by the server.</span></label>
      <div><Button type="submit" disabled={submitting || categories.length === 0}>{submitting ? "Submitting…" : "Create ticket"}</Button></div>
    </form>
  );
}
