"use client";

import { PartnerVerification } from "./PartnerVerification";
import { startTransition, useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, NativeSelect } from "@arclivo/ui";
import { PageSkeleton } from "@arclivo/ui";
import { SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

interface PartnerProfile {
  partnerId: string; referralCode: string; displayName: string; email: string | null; phone: string | null;
  state: string | null; district: string | null; city: string | null; postalCode: string | null;
  preferredLanguage: string; salesExperience: string | null; workingArea: string | null; status: string;
}

export function SalesPartnerProfileWorkspace() {
  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({ state: "", district: "", city: "", postalCode: "", preferredLanguage: "en", salesExperience: "", workingArea: "" });
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const data = await salesApiFetch<PartnerProfile>("/api/v1/partner/profile");
      setProfile(data);
      setForm({ state: data.state ?? "", district: data.district ?? "", city: data.city ?? "", postalCode: data.postalCode ?? "", preferredLanguage: data.preferredLanguage, salesExperience: data.salesExperience ?? "", workingArea: data.workingArea ?? "" });
    } catch (err) { setError(err); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(null); setMessage(null);
    try {
      const updated = await salesApiFetch<PartnerProfile>("/api/v1/partner/profile", { method: "PATCH", body: JSON.stringify(form) });
      setProfile(updated); setMessage("Profile details saved.");
    } catch (err) { setError(err); }
    finally { setSaving(false); }
  }
  if (loading && !profile) return <PageSkeleton />;
  return <div className="space-y-4">
    <SalesErrorBanner error={error} />
    {message && <p role="status" className="rounded-md border border-emerald-600/30 bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">{message}</p>}
    {profile && <>
      <Card><CardHeader className="flex flex-row items-center justify-between gap-3"><CardTitle>{profile.displayName}</CardTitle><Badge>{profile.status}</Badge></CardHeader><CardContent>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted-foreground">Partner ID</dt><dd className="font-mono font-semibold">{profile.partnerId}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Official email</dt><dd className="break-all">{profile.email ?? "Unavailable"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Verified phone</dt><dd>{profile.phone ?? "Unavailable"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Referral code</dt><dd className="font-mono">{profile.referralCode}</dd></div>
        </dl>
      </CardContent></Card>
      <PartnerVerification />
      <nav className="flex flex-wrap gap-4 text-sm text-primary" aria-label="Partner account">
        <a href="/partner/id-card">Digital ID</a><a href="/partner/payment-methods">Payment methods</a>
        <a href="/partner/notifications">Device reminders</a><a href="/partner/support">Account support</a>
      </nav>
      <Card><CardHeader><CardTitle>Contact and territory</CardTitle></CardHeader><CardContent>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {(["state", "district", "city", "postalCode", "workingArea"] as const).map((key) => <div key={key} className="space-y-1.5"><Label htmlFor={`partner-${key}`}>{key === "postalCode" ? "PIN code" : key === "workingArea" ? "Working area" : key[0].toUpperCase() + key.slice(1)}</Label><Input id={`partner-${key}`} maxLength={key === "postalCode" ? 16 : key === "workingArea" ? 160 : 80} value={form[key]} onChange={(event) => setForm((value) => ({ ...value, [key]: event.target.value }))} /></div>)}
          <div className="space-y-1.5"><Label htmlFor="partner-language">Preferred language</Label><NativeSelect id="partner-language" value={form.preferredLanguage} onChange={(event) => setForm((value) => ({ ...value, preferredLanguage: event.target.value }))}><option value="en">English</option><option value="hi">Hindi</option></NativeSelect></div>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="partner-experience">Sales experience</Label><textarea id="partner-experience" maxLength={500} rows={4} value={form.salesExperience} onChange={(event) => setForm((value) => ({ ...value, salesExperience: event.target.value }))} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>
          <div className="sm:col-span-2"><Button type="submit" loading={saving} loadingLabel="Saving...">Save profile</Button></div>
        </form>
      </CardContent></Card>
    </>}
  </div>;
}
