"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, NativeSelect } from "@arclivo/ui";

const templates = [
  ["onboarding", "Onboarding information"], ["trial", "Trial reminder"],
  ["renewal", "Subscription renewal"], ["installation", "Application installation"],
];

type Preview = { recipient: string; subject: string; text: string; messageId: string };
export function SchoolEmailForm({ endpoint }: { endpoint: string }) {
  const router = useRouter();
  const [template, setTemplate] = useState("");
  const [preview, setPreview] = useState<Preview>();
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ message: string; error: boolean }>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!template || (preview && !confirm)) return;
    setPending(true); setStatus(undefined);
    try {
      const result = await fetch(endpoint + (preview ? "/send-email" : "/preview-email"), {
        method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preview ? { ...preview, template, confirm } : { template }),
      });
      const body = await result.json().catch(() => null);
      if (!result.ok || !body?.data) {
        setStatus({ message: body?.error?.message ?? "Email workflow is unavailable.", error: true });
        return;
      }
      if (!preview) {
        setPreview({ ...body.data, messageId: crypto.randomUUID() }); setConfirm(false);
        return;
      }
      const labels = {
        PROVIDER_ACCEPTED: "Email accepted by the provider.",
        PROVIDER_REJECTED: "The provider rejected the message.",
        SENDING: "The delivery request is pending or awaiting confirmation.",
        UNKNOWN: "Provider status is unknown. Review delivery history before creating another message.",
      } as const;
      const code = body.data.status as keyof typeof labels;
      setStatus({ error: code !== "PROVIDER_ACCEPTED", message: labels[code] ?? labels.UNKNOWN });
      setConfirm(false); setPreview(undefined); setTemplate("");
      router.refresh();
    } catch {
      setStatus({ error: true, message: "The connection was interrupted. If you already sent the message, check delivery history." });
    } finally { setPending(false); }
  }
  return <form className="grid gap-3" onSubmit={submit}>
    <label className="grid gap-1 text-sm">Message template
      <NativeSelect value={template} required disabled={pending} onChange={(event) => {
        setTemplate(event.target.value); setPreview(undefined); setConfirm(false); setStatus(undefined);
      }}>
        <option value="">Select a template</option>{templates.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </NativeSelect>
    </label>
    {preview && <div className="space-y-2 rounded-lg border p-3 text-sm">
      <p><strong>Recipient</strong> {preview.recipient}</p><p><strong>Subject</strong> {preview.subject}</p>
      <p className="whitespace-pre-wrap break-words text-muted-foreground">{preview.text}</p>
      <label className="flex items-start gap-2"><input type="checkbox" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} required />
        I verified the official recipient and their approval to receive this message.
      </label>
    </div>}
    <div className="flex flex-wrap items-center gap-2">
      <Button type="submit" size="sm" loading={pending}>{preview ? "Send email" : "Preview email"}</Button>
      {preview && <Button type="button" disabled={pending} size="sm" variant="outline" onClick={() => { setPreview(undefined); setConfirm(false); }}>Discard preview</Button>}
      {status && <p role={status.error ? "alert" : "status"} className={status.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{status.message}</p>}
    </div>
  </form>;
}
