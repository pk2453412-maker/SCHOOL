"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button, Card, CardContent, Input, Label } from "@arclivo/ui";

interface DomainSchoolOption { id: string; name: string; slug: string; schoolCode: string; status: string }
interface OwnershipChallenge { recordName: string; recordValue: string; expiresInMinutes: number }

export function PlatformDomainConnectForm({ initialSchools }: { initialSchools: DomainSchoolOption[] }) {
  const [schools, setSchools] = useState(initialSchools);
  const [search, setSearch] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [hostname, setHostname] = useState("");
  const [redirectToPrimary, setRedirectToPrimary] = useState(false);
  const [challenge, setChallenge] = useState<OwnershipChallenge | null>(null);
  const [domainId, setDomainId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/v1/platform/domains/schools${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ""}`, { cache: "no-store" });
        const payload = await response.json() as { data?: DomainSchoolOption[] };
        if (response.ok) setSchools(payload.data ?? []);
      } catch {
        setError("School search is unavailable. Retry the page or choose from the loaded list.");
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setChallenge(null);
    setDomainId(null);
    try {
      const response = await fetch("/api/v1/platform/domains", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ schoolId, hostname, redirectToPrimary }),
      });
      const payload = await response.json() as { data?: { domain: { id: string }; challenge: OwnershipChallenge }; error?: { message?: string } };
      if (!response.ok || !payload.data) throw new Error(payload.error?.message ?? "Domain verification could not be started.");
      setDomainId(payload.data.domain.id);
      setChallenge(payload.data.challenge);
      setHostname("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Domain verification could not be started.");
    } finally {
      setBusy(false);
    }
  }

  return <Card>
    <CardContent className="space-y-4 p-5">
      <div><h2 className="font-semibold">Connect a custom domain</h2><p className="mt-1 text-sm text-muted-foreground">This reserves the hostname and creates an ownership challenge. It does not change DNS or activate routing.</p></div>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void connect(event)}>
        <label className="space-y-1.5 text-sm sm:col-span-2"><span>Find school</span><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, school code, or slug" /></label>
        <label className="space-y-1.5 text-sm"><span>School</span><select required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={schoolId} onChange={(event) => setSchoolId(event.target.value)}><option value="">Select a school</option>{schools.map((school) => <option key={school.id} value={school.id}>{school.name} · {school.schoolCode}</option>)}</select></label>
        <label className="space-y-1.5 text-sm"><span>Custom hostname</span><Input required value={hostname} onChange={(event) => setHostname(event.target.value)} placeholder="www.school.example" autoComplete="url" /></label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={redirectToPrimary} onChange={(event) => setRedirectToPrimary(event.target.checked)} />Redirect this hostname to the school&apos;s primary domain after activation</label>
        <div className="sm:col-span-2"><Button type="submit" disabled={busy || !schoolId}>{busy ? "Creating verification challenge…" : "Create pending domain"}</Button></div>
      </form>
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {challenge && domainId && <div role="status" className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
        <div><p className="font-semibold">Add this ownership TXT record</p><p className="mt-1 text-xs text-muted-foreground">The value is shown once. Save it before leaving this page; if lost, use Regenerate challenge on the domain detail page.</p></div>
        <Record label="Record name" value={challenge.recordName} />
        <Record label="Record value" value={challenge.recordValue} />
        <p className="text-xs text-muted-foreground">Expires in about {challenge.expiresInMinutes} minutes. Domain ownership is still pending.</p>
        <Link href={`/admin/domains/${domainId}`} className="inline-flex text-sm font-medium text-primary hover:underline">Open domain verification details</Link>
      </div>}
    </CardContent>
  </Card>;
}

function Record({ label, value }: { label: string; value: string }) {
  return <div><Label className="text-xs text-muted-foreground">{label}</Label><code className="mt-1 block break-all rounded-lg border border-border bg-background p-2 text-xs">{value}</code></div>;
}
