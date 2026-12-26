"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button, Input, NativeSelect } from "@arclivo/ui";

export function ControlField({ name, label, value, type, required, options, minLength, pattern, maxLength = 500 }: {
  name: string; label: string; value?: string | null; type?: string; required?: boolean; maxLength?: number; minLength?: number; pattern?: string;
  options?: readonly (string | readonly [string, string])[];
}) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}{options ?
    <NativeSelect name={name} defaultValue={value ?? ""} required={required}>
      <option value="">Choose</option>{options.map((option) => {
        const [key, title] = typeof option === "string" ? [option, option.replaceAll("_", " ")] : option;
        return <option key={key} value={key}>{title}</option>;
      })}
    </NativeSelect> : <Input name={name} type={type ?? "text"} defaultValue={value ?? ""} required={required} minLength={minLength} pattern={pattern} maxLength={maxLength} />}
  </label>;
}

export function SchoolControlForm({ endpoint, label, method = "POST", fields, payload, booleanFields = [], nullFields = [], multipart = false, reset = false }: {
  endpoint: string; label: string; method?: "POST" | "PATCH";
  fields?: ReactNode; payload?: Record<string, string | number | boolean>; booleanFields?: string[];
  nullFields?: string[]; multipart?: boolean; reset?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ error: boolean; message: string }>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const request: Record<string, FormDataEntryValue | boolean | number | null> = { ...Object.fromEntries(data), ...payload };
    for (const key of booleanFields) request[key] = data.has(key);
    for (const key of nullFields) if (request[key] === "") request[key] = null;
    setPending(true); setStatus(undefined);
    try {
      const response = await fetch(endpoint, { method, headers: multipart ? undefined : { "Content-Type": "application/json" },
        body: multipart ? data : JSON.stringify(request) });
      const body = await response.json().catch(() => null);
      if (!response.ok) { setStatus({ error: true, message: body?.error?.message ?? "The change could not be saved." }); return; }
      if (reset) form.reset();
      setStatus({ error: false, message: "Saved." });
      router.refresh();
    } catch { setStatus({ error: true, message: "Unable to reach the server. Try again." }); }
    finally { setPending(false); }
  }
  return <form className="grid gap-3" onSubmit={submit} aria-busy={pending} onChange={() => setStatus(undefined)}>
    <fieldset disabled={pending} className="grid min-w-0 gap-3">{fields}</fieldset>
    <div className="flex flex-wrap items-center gap-2">
      <Button type="submit" size="sm" loading={pending}>{label}</Button>
      {status && <p role={status.error ? "alert" : "status"} className={status.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{status.message}</p>}
    </div>
  </form>;
}

export function SchoolChangeConfirmation({ text }: { text: string }) {
  return <>
    <ControlField name="reason" label="Reason for the change" required />
    <label className="flex items-start gap-2 text-sm"><input className="mt-0.5" name="confirm" type="checkbox" required />{text}</label>
  </>;
}
