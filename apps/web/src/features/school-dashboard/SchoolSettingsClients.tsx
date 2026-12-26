"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, NativeSelect, Switch } from "@arclivo/ui";

export function SchoolProfileAndBrandingForm({
  mode = "all",
  canEdit,
  initialData,
}: {
  mode?: "school" | "branding" | "regional" | "all";
  canEdit: boolean;
  initialData: {
    schoolName: string;
    schoolCode: string;
    legalName: string;
    educationBoard: string;
    affiliationNumber: string;
    email: string;
    phone: string;
    addressLine1: string;
    city: string;
    stateProvince: string;
    postalCode: string;
    logoAssetId: string;
    timezone: string;
    language: string;
    currency: string;
    brandingAssets: Array<{ id: string; filename: string; url: string }>;
  };
}) {
  const router = useRouter();
  const [form, setForm] = useState(initialData);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const payload: Record<string, unknown> = {};
      if (mode === "school" || mode === "all") {
        payload.schoolName = form.schoolName;
        payload.legalName = form.legalName || null;
        payload.educationBoard = form.educationBoard || null;
        payload.affiliationNumber = form.affiliationNumber || null;
        payload.email = form.email || null;
        payload.phone = form.phone || null;
        payload.addressLine1 = form.addressLine1 || null;
        payload.city = form.city || null;
        payload.stateProvince = form.stateProvince || null;
        payload.postalCode = form.postalCode || null;
      }
      if (mode === "branding" || mode === "all") {
        payload.logoAssetId = form.logoAssetId || null;
      }
      if (mode === "regional" || mode === "all") {
        payload.timezone = form.timezone;
        payload.language = form.language;
        payload.currency = form.currency.toUpperCase();
      }

      const res = await fetch("/api/v1/school/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ ok: false, text: json?.error?.message ?? "Failed to update settings." });
        return;
      }
      setStatusMsg({ ok: true, text: "Saved settings successfully." });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {(mode === "school" || mode === "all") && (
        <Card>
          <CardHeader><CardTitle className="text-base">School profile ({form.schoolCode})</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="sp-name">Display name</Label>
              <Input id="sp-name" disabled={!canEdit} value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.currentTarget.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-legal">Legal name</Label>
              <Input id="sp-legal" disabled={!canEdit} value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.currentTarget.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-board">Education board</Label>
              <Input id="sp-board" disabled={!canEdit} value={form.educationBoard} onChange={(e) => setForm({ ...form, educationBoard: e.currentTarget.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-aff">Affiliation number</Label>
              <Input id="sp-aff" disabled={!canEdit} value={form.affiliationNumber} onChange={(e) => setForm({ ...form, affiliationNumber: e.currentTarget.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-email">Official email</Label>
              <Input id="sp-email" type="email" disabled={!canEdit} value={form.email} onChange={(e) => setForm({ ...form, email: e.currentTarget.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-phone">Phone</Label>
              <Input id="sp-phone" disabled={!canEdit} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.currentTarget.value })} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="sp-addr">Street address</Label>
              <Input id="sp-addr" disabled={!canEdit} value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.currentTarget.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-city">City</Label>
              <Input id="sp-city" disabled={!canEdit} value={form.city} onChange={(e) => setForm({ ...form, city: e.currentTarget.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-state">State / Province</Label>
              <Input id="sp-state" disabled={!canEdit} value={form.stateProvince} onChange={(e) => setForm({ ...form, stateProvince: e.currentTarget.value })} />
            </div>
          </CardContent>
        </Card>
      )}

      {(mode === "branding" || mode === "all") && (
        <Card>
          <CardHeader><CardTitle className="text-base">School ERP branding</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-xs">
            <p className="text-muted-foreground">
              Select a verified public BRANDING or WEBSITE image asset for the ERP sidebar header. Private registration files are never exposed.
            </p>
            <div className="space-y-1">
              <Label htmlFor="sp-logo">Active school logo asset</Label>
              <NativeSelect
                id="sp-logo"
                disabled={!canEdit}
                value={form.logoAssetId}
                onChange={(e) => setForm({ ...form, logoAssetId: e.currentTarget.value })}
              >
                <option value="">Monogram fallback only</option>
                {form.brandingAssets.map((a) => (
                  <option key={a.id} value={a.id}>{a.filename}</option>
                ))}
              </NativeSelect>
            </div>
            <Link href="/portal/website/media" className="inline-block font-medium text-primary hover:underline">
              Upload branding image in Website Media Library →
            </Link>
          </CardContent>
        </Card>
      )}

      {(mode === "regional" || mode === "all") && (
        <Card>
          <CardHeader><CardTitle className="text-base">Regional & locale settings</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="sp-tz">Timezone (IANA)</Label>
              <Input id="sp-tz" disabled={!canEdit} value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.currentTarget.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-lang">Default language</Label>
              <Input id="sp-lang" disabled={!canEdit} value={form.language} onChange={(e) => setForm({ ...form, language: e.currentTarget.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-cur">Currency (ISO-4217)</Label>
              <Input id="sp-cur" maxLength={3} disabled={!canEdit} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.currentTarget.value.toUpperCase() })} />
            </div>
          </CardContent>
        </Card>
      )}

      {statusMsg && (
        <p className={`text-xs font-medium ${statusMsg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`} role="status">
          {statusMsg.text}
        </p>
      )}

      {canEdit && (
        <Button type="submit" disabled={busy}>
          {busy ? "Saving..." : "Save changes"}
        </Button>
      )}
    </form>
  );
}

export function SchoolBranchesManager({
  canCreate,
  initialBranches,
}: {
  canCreate: boolean;
  initialBranches: Array<{
    id: string;
    code: string;
    name: string;
    city: string | null;
    timezone: string;
    isPrimary: boolean;
    isActive: boolean;
  }>;
}) {
  const router = useRouter();
  const [branches, setBranches] = useState(initialBranches);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/school/settings/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, name, city: city || null, timezone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Could not create branch.");
        return;
      }
      setBranches((prev) => [...prev, json.data]);
      setCode("");
      setName("");
      setCity("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-2">
        {branches.map((b) => (
          <Card key={b.id}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium text-foreground">{b.name}</p>
                <p className="text-xs text-muted-foreground">
                  {b.code}{b.city ? ` · ${b.city}` : ""} · {b.timezone}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {b.isPrimary && <Badge>Primary</Badge>}
                <Badge variant={b.isActive ? "secondary" : "destructive"}>
                  {b.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {canCreate && (
        <Card>
          <CardHeader><CardTitle className="text-base">Add campus branch</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="br-code">Branch code</Label>
                <Input id="br-code" required value={code} onChange={(e) => setCode(e.currentTarget.value)} placeholder="NORTH-01" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="br-name">Branch name</Label>
                <Input id="br-name" required value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder="North Campus" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="br-city">City</Label>
                <Input id="br-city" value={city} onChange={(e) => setCity(e.currentTarget.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="br-tz">Timezone</Label>
                <Input id="br-tz" required value={timezone} onChange={(e) => setTimezone(e.currentTarget.value)} />
              </div>
              {errorMsg && <p className="text-xs text-destructive sm:col-span-2">{errorMsg}</p>}
              <div className="sm:col-span-2">
                <Button type="submit" disabled={busy}>{busy ? "Creating..." : "Create branch"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function SchoolAcademicSessionsManager({
  canManage,
  initialSessions,
}: {
  canManage: boolean;
  initialSessions: Array<{
    id: string;
    code: string;
    name: string;
    startDate: string;
    endDate: string;
    status: string;
    isCurrent: boolean;
    isLocked: boolean;
  }>;
}) {
  const router = useRouter();
  const [sessions, setSessions] = useState(initialSessions);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const runAction = async (sessionId: string, action: "SET_CURRENT" | "LOCK" | "UNLOCK" | "ARCHIVE") => {
    const res = await fetch("/api/v1/school/settings/academic-sessions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, action }),
    });
    if (res.ok) {
      const refreshed = await fetch("/api/v1/school/settings/academic-sessions").then((r) => r.json());
      if (Array.isArray(refreshed?.data?.sessions)) {
        setSessions(refreshed.data.sessions);
      }
      router.refresh();
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/school/settings/academic-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, name, startDate, endDate, setCurrent: false }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Failed to create session.");
        return;
      }
      setSessions((prev) => [json.data, ...prev]);
      setCode("");
      setName("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        {sessions.map((s) => (
          <Card key={s.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{s.code} · {s.name}</span>
                  {s.isCurrent && <Badge>Current</Badge>}
                  {s.isLocked && <Badge variant="secondary">Locked</Badge>}
                  <Badge variant="outline">{s.status}</Badge>
                </div>
                <p className="mt-1 text-muted-foreground">
                  {String(s.startDate).slice(0, 10)} to {String(s.endDate).slice(0, 10)}
                </p>
              </div>
              {canManage && s.status !== "ARCHIVED" && (
                <div className="flex flex-wrap gap-1.5">
                  {!s.isCurrent && (
                    <Button type="button" size="sm" variant="outline" onClick={() => void runAction(s.id, "SET_CURRENT")}>
                      Set global current
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="ghost" onClick={() => void runAction(s.id, s.isLocked ? "UNLOCK" : "LOCK")}>
                    {s.isLocked ? "Unlock" : "Lock"}
                  </Button>
                  {!s.isCurrent && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => void runAction(s.id, "ARCHIVE")}>
                      Archive
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {canManage && (
        <Card>
          <CardHeader><CardTitle className="text-base">Create academic session</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="as-code">Code</Label>
                <Input id="as-code" required value={code} onChange={(e) => setCode(e.currentTarget.value)} placeholder="2027-28" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="as-name">Session name</Label>
                <Input id="as-name" required value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder="Academic Year 2027–2028" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="as-start">Start date</Label>
                <Input id="as-start" type="date" required value={startDate} onChange={(e) => setStartDate(e.currentTarget.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="as-end">End date</Label>
                <Input id="as-end" type="date" required value={endDate} onChange={(e) => setEndDate(e.currentTarget.value)} />
              </div>
              {errorMsg && <p className="text-xs text-destructive sm:col-span-2">{errorMsg}</p>}
              <div className="sm:col-span-2">
                <Button type="submit" disabled={busy}>{busy ? "Creating..." : "Create session"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function NotificationPreferencesClient({
  initialInApp,
  initialEmail,
  initialCategories,
  registry,
}: {
  initialInApp: boolean;
  initialEmail: boolean;
  initialCategories: Record<string, boolean>;
  registry: Array<{ key: string; label: string; description: string; status: string }>;
}) {
  const [inAppEnabled, setInAppEnabled] = useState(initialInApp);
  const [emailEnabled, setEmailEnabled] = useState(initialEmail);
  const [categories, setCategories] = useState(initialCategories);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setBusy(true);
    setSaved(false);
    try {
      const res = await fetch("/api/v1/school/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inAppEnabled, emailEnabled, categories }),
      });
      if (res.ok) setSaved(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader><CardTitle className="text-base">Delivery channels</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span>In-app portal notification center</span>
            <Switch checked={inAppEnabled} onCheckedChange={setInAppEnabled} />
          </div>
          <div className="flex items-center justify-between">
            <span>Email alerts for urgent operational updates</span>
            <Switch checked={emailEnabled} onCheckedChange={setEmailEnabled} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Categories</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {registry.map((cat) => (
            <div key={cat.key} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{cat.label}</p>
                  {cat.status === "PLANNED" && <Badge variant="outline">Planned</Badge>}
                </div>
                <p className="text-muted-foreground">{cat.description}</p>
              </div>
              {cat.status === "AVAILABLE" ? (
                <Switch
                  checked={categories[cat.key] !== false}
                  onCheckedChange={(v) => setCategories((prev) => ({ ...prev, [cat.key]: v }))}
                />
              ) : (
                <span className="text-muted-foreground">Future phase</span>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="button" disabled={busy} onClick={handleSave}>
          {busy ? "Saving..." : "Save notification preferences"}
        </Button>
        {saved && <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Saved.</span>}
      </div>
    </div>
  );
}

export function SecuritySessionsClient({
  initialSessions,
}: {
  initialSessions: Array<{
    id: string;
    schoolName: string | null;
    authenticationLevel: string;
    ipAddress: string | null;
    userAgent: string | null;
    lastActivityAt: string;
    isCurrent: boolean;
  }>;
}) {
  const [sessions, setSessions] = useState(initialSessions);

  const revoke = async (sessionId: string) => {
    const res = await fetch("/api/v1/school/settings/security/sessions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    }
  };

  return (
    <div className="space-y-3">
      {sessions.map((s) => (
        <Card key={s.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-foreground">{s.schoolName ?? "Platform / Unbound session"}</span>
                {s.isCurrent && <Badge>Current session</Badge>}
                <Badge variant="outline">{s.authenticationLevel}</Badge>
              </div>
              <p className="text-muted-foreground">
                IP: {s.ipAddress ?? "Unknown"} · Last activity: {s.lastActivityAt.slice(0, 16).replace("T", " ")}
              </p>
              {s.userAgent && <p className="max-w-xl truncate text-[11px] text-muted-foreground">{s.userAgent}</p>}
            </div>
            {!s.isCurrent && (
              <Button type="button" size="sm" variant="outline" onClick={() => void revoke(s.id)}>
                Revoke session
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function InviteSchoolUserForm({
  roles,
  branches,
}: {
  roles: Array<{ id: string; key: string; displayName: string; scopeType: string }>;
  branches: Array<{ id: string; name: string; code: string }>;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [roleId, setRoleId] = useState(roles[0]?.id ?? "");
  const [selectedBranches, setSelectedBranches] = useState<string[]>(branches[0] ? [branches[0].id] : []);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleBranch = (id: string) => {
    setSelectedBranches((prev) =>
      prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !firstName.trim() || !lastName.trim()) {
      setErrorMsg("Enter first name, last name, and work email.");
      return;
    }
    if (branches.length > 0 && selectedBranches.length === 0) {
      setErrorMsg("Select at least one authorized branch for the invited user.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/school/settings/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          roleId,
          branchIds: selectedBranches,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Failed to invite user.");
        return;
      }
      router.push("/portal/settings/users");
      router.refresh();
    } catch {
      setErrorMsg("Unable to reach the server. Check your connection and retry sending the invitation.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Invite authorized member</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="inv-first">First name</Label>
              <Input id="inv-first" required value={firstName} onChange={(e) => setFirstName(e.currentTarget.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="inv-last">Last name</Label>
              <Input id="inv-last" required value={lastName} onChange={(e) => setLastName(e.currentTarget.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="inv-email">Work email</Label>
            <Input id="inv-email" type="email" required value={email} onChange={(e) => setEmail(e.currentTarget.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="inv-role">Initial role</Label>
            <NativeSelect id="inv-role" value={roleId} onChange={(e) => setRoleId(e.currentTarget.value)}>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.displayName} ({r.scopeType})
                </option>
              ))}
            </NativeSelect>
          </div>
          {branches.length > 0 && (
            <div className="space-y-1.5">
              <Label>Authorized branch assignments</Label>
              <div className="flex flex-wrap gap-2">
                {branches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleBranch(b.id)}
                    className={`rounded-md border px-2.5 py-1 text-xs ${
                      selectedBranches.includes(b.id)
                        ? "border-primary bg-primary/10 font-medium text-primary"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {errorMsg && <p className="text-xs text-destructive" role="alert">{errorMsg}</p>}
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={busy || !roleId}>
              {busy ? "Sending invite..." : "Create invitation"}
            </Button>
            <Link href="/portal/settings/users">
              <Button type="button" variant="ghost">Cancel</Button>
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
