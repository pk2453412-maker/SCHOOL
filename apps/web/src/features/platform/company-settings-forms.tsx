"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useState, type FormEvent } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, NativeSelect } from "@arclivo/ui";
import { notificationCategories } from "./company-notification-types";
import type { AdminPreferences, CompanyProfile, PersonalProfile } from "@/server/platform/company-settings.service";

type Section = "company" | "profile" | "preferences";
function useCompanySettings(section: Section) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [status, setStatus] = useState({ pending: false, message: "", failed: false });

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values: Record<string, unknown> = Object.fromEntries(data);
    if (section === "preferences") {
      values.mutedCategories = data.getAll("mutedCategories");
      values.dashboardLayout = data.getAll("dashboardLayout");
      values.pinnedNavigation = data.getAll("pinnedNavigation");
    }
    setStatus({ pending: true, message: "", failed: false });
    try {
      const response = await fetch("/api/v1/platform/company/settings", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, values }),
      });
      const result = await response.json();
      if (!response.ok) {
        setStatus({ pending: false, message: result.error?.message ?? "Unable to save settings.", failed: true });
        return;
      }
      if (section === "preferences") {
        if (typeof values.theme === "string") setTheme(values.theme);
        window.dispatchEvent(new Event("arclivo:company-notifications-changed"));
      }
      setStatus({ pending: false, message: "Changes saved.", failed: false });
      router.refresh();
    } catch {
      setStatus({ pending: false, message: "Unable to save settings. Please try again.", failed: true });
    }
  }
  return { save, status };
}

function FormStatus({ status }: { status: { pending: boolean; message: string; failed: boolean } }) {
  return <div className="mt-4 flex flex-wrap items-center gap-3">
    <Button loading={status.pending} type="submit">Save changes</Button>
    {status.message && <p role={status.failed ? "alert" : "status"} className={status.failed ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{status.message}</p>}
  </div>;
}

function TextField({ name, label, value, type = "text", max = 200, required, long }: {
  name: string; label: string; value?: string; type?: string; max?: number; required?: boolean; long?: boolean;
}) {
  return <div className={long ? "grid gap-2 md:col-span-2" : "grid gap-2"}>
    <Label htmlFor={name}>{label}</Label>
    {long ? <textarea className="min-h-24 rounded-md border border-border bg-background px-3 py-2 text-sm" id={name} name={name} maxLength={max} defaultValue={value ?? ""} required={required} />
      : <Input id={name} name={name} type={type} maxLength={max} defaultValue={value ?? ""} required={required} />}
  </div>;
}

export function CompanyProfileForm({ initial }: { initial: CompanyProfile | null }) {
  const { save, status } = useCompanySettings("company");
  return <Card><CardHeader><CardTitle>Company details</CardTitle></CardHeader><CardContent>
    <form onSubmit={save}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextField name="companyName" label="Legal company name" value={initial?.companyName} required />
        <TextField name="brandName" label="Brand name" value={initial?.brandName} />
        <TextField name="logoUrl" label="Company logo URL" value={initial?.logoUrl} type="url" max={500} />
        <TextField name="website" label="Official website" value={initial?.website} type="url" max={500} />
        <TextField name="businessEmail" label="Business email" value={initial?.businessEmail} type="email" max={254} />
        <TextField name="supportEmail" label="Support email" value={initial?.supportEmail} type="email" max={254} />
        <TextField name="phone" label="Business phone" value={initial?.phone} type="tel" max={40} />
        <TextField name="taxRegistration" label="Tax registration" value={initial?.taxRegistration} max={80} />
        <TextField name="address" label="Company address" value={initial?.address} max={1000} long />
        <TextField name="invoiceHeader" label="Invoice header" value={initial?.invoiceHeader} max={1000} long />
      </div>
      <FormStatus status={status} />
    </form>
  </CardContent></Card>;
}

export function AdminPersonalForm({ initial, displayName, phone }: { initial: PersonalProfile | null; displayName: string; phone: string | null }) {
  const { save, status } = useCompanySettings("profile");
  return <Card><CardHeader><CardTitle>Edit profile</CardTitle></CardHeader><CardContent>
    <form onSubmit={save}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextField name="displayName" label="Full name" value={displayName} required />
        <TextField name="designation" label="Designation" value={initial?.designation} />
        <TextField name="contactPhone" label="Contact mobile number" value={initial?.contactPhone ?? phone ?? ""} type="tel" max={40} />
        <TextField name="photoUrl" label="Profile photo URL" value={initial?.photoUrl} type="url" max={500} />
      </div>
      <FormStatus status={status} />
    </form>
  </CardContent></Card>;
}

export function AdminPreferencesForm({ initial }: { initial: AdminPreferences | null }) {
  const { save, status } = useCompanySettings("preferences");
  return <Card id="notification-preferences" className="scroll-mt-20"><CardHeader><CardTitle>Workspace preferences</CardTitle></CardHeader><CardContent>
    <form onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">Language preference
          <NativeSelect name="language" defaultValue={initial?.language ?? "en"}><option value="en">English</option><option value="hi">Hindi</option></NativeSelect>
        </label>
        <label className="grid gap-2 text-sm font-medium">Theme
          <NativeSelect name="theme" defaultValue={initial?.theme ?? "system"}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></NativeSelect>
        </label>
        <label className="grid gap-2 text-sm font-medium">Date format
          <NativeSelect name="dateFormat" defaultValue={initial?.dateFormat ?? "medium"}><option value="medium">Medium</option><option value="short">Short</option><option value="long">Long</option></NativeSelect>
        </label>
        <label className="grid gap-2 text-sm font-medium">Default reporting period
          <NativeSelect name="defaultReportingPeriod" defaultValue={initial?.defaultReportingPeriod ?? "30d"}><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option></NativeSelect>
        </label>
        <TextField name="timezone" label="Reporting display time zone" value={initial?.timezone ?? "UTC"} max={64} required />
        <TextField name="currency" label="Preferred currency code" value={initial?.currency ?? "INR"} max={3} required />
      </div>
      <fieldset className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <legend className="pr-2 text-sm font-semibold">Mute notification categories</legend>
        {Object.entries(notificationCategories).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="mutedCategories" value={key} defaultChecked={initial?.mutedCategories.some((category) => category === key)} />{label}
        </label>)}
      </fieldset>
      <fieldset className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <legend className="pr-2 text-sm font-semibold">Dashboard sections</legend>
        {["health", "schools", "sales", "finance", "support", "websites", "activity"].map((section) => <label key={section} className="flex items-center gap-2 text-sm capitalize"><input type="checkbox" name="dashboardLayout" value={section} defaultChecked={initial?.dashboardLayout.includes(section as NonNullable<AdminPreferences>["dashboardLayout"][number]) ?? true} />{section}</label>)}
      </fieldset>
      <fieldset className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <legend className="pr-2 text-sm font-semibold">Pinned navigation items</legend>
        {[["/admin", "Dashboard"], ["/admin/schools", "Schools"], ["/admin/sales", "Sales"], ["/admin/finance", "Finance"], ["/admin/support", "Support"], ["/admin/websites", "Websites"], ["/admin/system", "System"], ["/admin/settings", "Settings"]].map(([value, label]) => <label key={value} className="flex items-center gap-2 text-sm"><input type="checkbox" name="pinnedNavigation" value={value} defaultChecked={initial?.pinnedNavigation.includes(value as NonNullable<AdminPreferences>["pinnedNavigation"][number])} />{label}</label>)}
      </fieldset>
      <FormStatus status={status} />
    </form>
  </CardContent></Card>;
}

export function AdminPasswordForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (fields.newPassword !== fields.confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: fields.currentPassword, newPassword: fields.newPassword }),
      });
      if (response.ok) { window.location.assign("/admin-login"); return; }
      const result = await response.json();
      setError(result.error ?? "Password could not be updated.");
    } catch {
      setError("Password could not be updated. Please try again.");
    } finally { setPending(false); }
  }

  return <Card id="change-password" className="scroll-mt-20"><CardHeader><CardTitle>Change password</CardTitle></CardHeader><CardContent>
    <form className="grid max-w-lg gap-3" onSubmit={submit}>
      <Label htmlFor="currentPassword">Current password</Label><Input type="password" minLength={8} maxLength={1024} autoComplete="current-password" id="currentPassword" name="currentPassword" required />
      <Label htmlFor="newPassword">New password</Label><Input type="password" minLength={12} maxLength={1024} autoComplete="new-password" id="newPassword" name="newPassword" required />
      <Label htmlFor="confirmPassword">Confirm new password</Label><Input type="password" minLength={12} maxLength={1024} autoComplete="new-password" id="confirmPassword" name="confirmPassword" required />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" loading={pending}>Update password</Button>
    </form>
  </CardContent></Card>;
}


export function AdminRecoveryCodesForm() {
  const [codes, setCodes] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function rotate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError("");
    setCodes([]);
    try {
      const response = await fetch("/api/v1/platform/company/two-factor", { method: "PATCH",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const result = await response.json();
      if (!response.ok) { setError(result.error?.message ?? "Unable to rotate recovery codes."); return; }
      setCodes(result.data.recoveryCodes);
      form.reset();
    } catch {
      setError("Unable to rotate recovery codes. Please try again.");
    } finally { setPending(false); }
  }

  return <Card><CardHeader><CardTitle>Authenticator recovery codes</CardTitle></CardHeader><CardContent>
    <form className="grid max-w-lg gap-3" onSubmit={rotate}>
      <p className="text-sm text-muted-foreground">Generating new codes invalidates all previous recovery codes.</p>
      <Label htmlFor="rotate-password">Current password</Label><Input type="password" name="currentPassword" id="rotate-password" autoComplete="current-password" maxLength={256} required />
      <Label htmlFor="rotate-code">Authenticator code</Label><Input name="code" id="rotate-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" loading={pending}>Generate new codes</Button>
    </form>
    {codes.length > 0 && <div className="mt-4 max-w-lg rounded-lg border border-border p-3">
      <p role="status" className="mb-2 text-sm">Store these codes somewhere secure. They are shown once.</p>
      <ul className="grid grid-cols-2 gap-2 text-sm">{codes.map((code) => <li key={code}><code>{code}</code></li>)}</ul>
      <Button className="mt-3" type="button" size="sm" variant="outline" onClick={() => setCodes([])}>Hide codes</Button>
    </div>}
  </CardContent></Card>;
}
