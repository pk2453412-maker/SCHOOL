"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Input, NativeSelect } from "@arclivo/ui";

export function SchoolInvitationForm({ inviteRoles, endpoint, ownerName, ownerEmail, adminName, adminEmail, branches }: {
  inviteRoles: string[]; endpoint: string; ownerName?: string; ownerEmail?: string; adminName?: string; adminEmail?: string; branches: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [role, setRole] = useState("SCHOOL_OWNER");
  const [branchId, setBranchId] = useState("");
  const [name, setName] = useState(ownerName ?? "");
  const [email, setEmail] = useState(ownerEmail ?? "");
  const [pending, setPending] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setError(""); setLink("");
    try {
      const response = await fetch(endpoint, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, displayName: name, email: email.trim(), branchId: role === "BRANCH_ADMIN" ? branchId : undefined }) });
      const body = await response.json().catch(() => null);
      if (!response.ok || typeof body?.data?.invitationPath !== "string") {
        setError(body?.error?.message ?? "The invitation could not be created.");
        return;
      }
      setLink(new URL(body.data.invitationPath, window.location.origin).toString());
      router.refresh();
    } catch {
      setError("Unable to reach the server. Try again.");
    } finally { setPending(false); }
  }
  return <form className="grid gap-3" onSubmit={submit}>
    <label className="grid gap-1 text-sm">School role<NativeSelect value={role} onChange={(event) => {
      const value = event.target.value;
      setRole(value); setLink(""); setError("");
      setName((value === "SCHOOL_OWNER" ? ownerName : adminName) ?? "");
      setEmail((value === "SCHOOL_OWNER" ? ownerEmail : adminEmail) ?? "");
    }}><option value="SCHOOL_OWNER">School owner</option>{inviteRoles.includes("SCHOOL_ADMIN") && <option value="SCHOOL_ADMIN">School administrator</option>}
      {inviteRoles.includes("BRANCH_ADMIN") && branches.length > 0 && <option value="BRANCH_ADMIN">Branch administrator</option>}
    </NativeSelect></label>
    {role === "BRANCH_ADMIN" && <label className="grid gap-1 text-sm">Branch<NativeSelect value={branchId} required onChange={(event) => setBranchId(event.target.value)}>
      <option value="">Select an active branch</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
    </NativeSelect></label>}
    <label className="grid gap-1 text-sm">Full name<Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={200} /></label>
    <label className="grid gap-1 text-sm">Official email<Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} /></label>
    <Button className="w-fit" type="submit" size="sm" loading={pending}>Generate invitation link</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {link && <label className="grid gap-1 text-sm">Copy this one-time link and send it to the official email above. It expires in 72 hours.
      <Input readOnly value={link} onFocus={(event) => event.target.select()} /></label>}
  </form>;
}

export function SchoolInvitationAcceptance() {
  const [existing, setExisting] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (!token) { setError("Open the full invitation link provided by the school."); return; }
    const data = new FormData(event.currentTarget);
    setPending(true); setError("");
    try {
      const response = await fetch("/api/auth/school-invitation", { method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password: existing ? undefined : data.get("password") }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) { setError(body?.error?.message ?? "The invitation could not be accepted."); return; }
      window.history.replaceState(null, "", window.location.pathname);
      setDone(true);
    } catch {
      setError("Unable to reach the server. Try again.");
    } finally { setPending(false); }
  }
  if (done) return <div className="space-y-3"><p role="status">Your school invitation was accepted. Sign in to select the school.</p>
    <Button asChild><Link href="/login">School sign-in</Link></Button></div>;
  return <form className="grid gap-3" onSubmit={submit}>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={existing} onChange={(event) => setExisting(event.target.checked)} />I already have an Arclivo account</label>
    {existing ? <p className="text-sm">Sign in with the invited email and reopen this link. <Link href="/login" target="_blank" rel="noreferrer" className="text-primary underline">Open sign-in</Link></p>
      : <label className="grid gap-1 text-sm">Create a passphrase<Input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} required /></label>}
    <Button type="submit" loading={pending}>Accept invitation</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </form>;
}
