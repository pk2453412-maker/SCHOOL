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
    const form = new FormData(event.currentTarget);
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
      else setStatus(`Ticket ${payload.data.ticketNumber} was created.`);
    } catch {
      setStatus("The ticket could not be created.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      {status && <InlineAlert variant={status.includes("was created") ? "success" : "warning"}>{status}</InlineAlert>}
      <label className="grid gap-1 text-sm font-medium">Subject<input name="subject" minLength={3} maxLength={200} required className="h-10 rounded-md border border-border bg-background px-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-medium">Category
        <select name="categoryId" required className="h-10 rounded-md border border-border bg-background px-3 font-normal">
          <option value="">Select category</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">Priority
        <select name="priority" className="h-10 rounded-md border border-border bg-background px-3 font-normal">
          <option>MEDIUM</option><option>LOW</option><option>HIGH</option><option>URGENT</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">Description<textarea name="description" minLength={10} maxLength={20000} required rows={8} className="rounded-md border border-border bg-background p-3 font-normal" /></label>
      <div><Button type="submit" disabled={submitting || categories.length === 0}>{submitting ? "Submitting…" : "Create ticket"}</Button></div>
    </form>
  );
}
