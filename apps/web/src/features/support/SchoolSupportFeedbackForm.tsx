"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Label, NativeSelect, Textarea } from "@arclivo/ui";

export function SchoolSupportFeedbackForm({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true); setMessage("");
    try {
      const response = await fetch(`/api/v1/school/support/tickets/${encodeURIComponent(ticketId)}/feedback`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: Number(data.get("rating")), resolved: data.get("resolved") === "true", comment: data.get("comment") || undefined }),
      });
      const result = await response.json().catch(() => null);
      setFailed(!response.ok);
      setMessage(response.ok ? "Thank you. Your support feedback was saved." : result?.error?.message ?? "Unable to save feedback.");
      if (response.ok) router.refresh();
    } catch {
      setFailed(true); setMessage("The support service is unavailable.");
    } finally { setPending(false); }
  }

  return <Card><CardHeader><CardTitle>Rate this support request</CardTitle></CardHeader><CardContent>
    <form className="grid gap-3" onSubmit={submit}>
      <Label>Rating<NativeSelect name="rating" defaultValue="5"><option value="5">5 · Excellent</option><option value="4">4 · Good</option><option value="3">3 · Okay</option><option value="2">2 · Poor</option><option value="1">1 · Very poor</option></NativeSelect></Label>
      <Label>Was your issue resolved?<NativeSelect name="resolved" defaultValue="true"><option value="true">Yes</option><option value="false">No</option></NativeSelect></Label>
      <Label>Comment (optional)<Textarea name="comment" maxLength={1000} rows={3} /></Label>
      {message ? <p role={failed ? "alert" : "status"} className={`text-sm ${failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-300"}`}>{message}</p> : null}
      <div><Button type="submit" loading={pending}>Submit feedback</Button></div>
    </form>
  </CardContent></Card>;
}
