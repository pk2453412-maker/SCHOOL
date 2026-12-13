"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";

type School = { id: string; name: string; schoolCode: string; slug: string; status: string };
const featureKeys = [
  ["student","Student portal"],["parent","Parent portal"],["teacher","Teacher portal"],["employee","Employee portal"],
  ["admin","Admin workspace"],["attendance","Attendance"],["fees","Fees"],["examinations","Examinations"],
  ["homework","Homework"],["lms","LMS"],["transport","Transport"],["library","Library"],["hostel","Hostel"],
  ["notifications","Notifications"],["communication","Communication"],
] as const;

export function CreateSchoolAppWizard() {
  const router = useRouter();
  const [schools, setSchools] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState("");
  const [applicationName, setApplicationName] = useState("");
  const [shortName, setShortName] = useState("");
  const [androidPackage, setAndroidPackage] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#DC2626");
  const [secondaryColor, setSecondaryColor] = useState("#991B1B");
  const [backgroundColor, setBackgroundColor] = useState("#FFFFFF");
  const [features, setFeatures] = useState<string[]>(["student","parent","attendance","notifications"]);
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch("/api/v1/platform/mobile-apps/schools")
      .then(async (response) => {
        const json = (await response.json()) as { data?: School[]; error?: { message: string } };
        if (!response.ok) throw new Error(json.error?.message ?? "Failed to load schools.");
        setSchools(json.data ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load schools."));
  }, []);

  const selected = schools.find((school) => school.id === schoolId) ?? null;

  async function createApplication() {
    if (!selected) return setError("Select a verified school.");
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/platform/mobile-apps", {
        method: "POST",
        headers: { "content-type":"application/json" },
        body: JSON.stringify({
          schoolId, applicationName, shortName, applicationVersion:"1.0.0",
          androidPackage: androidPackage.trim() || undefined, primaryColor, secondaryColor,
          backgroundColor, features,
        }),
      });
      const json = (await response.json()) as { data?: { id:string }; error?: {message:string} };
      if (!response.ok || !json.data) throw new Error(json.error?.message ?? "Failed to create application.");
      router.push(`/admin/mobile-apps/${json.data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create application.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle>Step {step} of 6</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {error ? <InlineAlert variant="error">{error}</InlineAlert> : null}
        {step === 1 ? (
          <div className="space-y-3">
            <label className="block space-y-1"><span className="text-sm font-medium">School</span>
              <select className="w-full rounded-md border bg-background px-3 py-2" value={schoolId} onChange={(event) => setSchoolId(event.target.value)}>
                <option value="">Select a school</option>
                {schools.map((school) => <option key={school.id} value={school.id}>{school.name} · {school.schoolCode}</option>)}
              </select>
            </label>
            {selected ? <div className="rounded-md border p-3 text-sm"><p className="font-semibold">{selected.name}</p><p className="text-muted-foreground">Code {selected.schoolCode} · Status {selected.status}</p></div> : null}
          </div>
        ) : null}
        {step === 2 ? (
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1"><span className="text-sm font-medium">Application name</span><input className="w-full rounded-md border bg-background px-3 py-2" value={applicationName} onChange={(event) => setApplicationName(event.target.value)} placeholder={selected?.name ?? "School application"} /></label>
            <label className="space-y-1"><span className="text-sm font-medium">Short name</span><input className="w-full rounded-md border bg-background px-3 py-2" value={shortName} onChange={(event) => setShortName(event.target.value)} placeholder="School" /></label>
            <label className="space-y-1 md:col-span-2"><span className="text-sm font-medium">Android application identifier (optional)</span><input className="w-full rounded-md border bg-background px-3 py-2 font-mono" value={androidPackage} onChange={(event) => setAndroidPackage(event.target.value)} placeholder={`com.arclivolabs.school.${selected?.slug.replace(/[^a-z0-9]/gi,"").toLowerCase() ?? "school"}`} /></label>
          </div>
        ) : null}
        {step === 3 ? (
          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1"><span className="text-sm font-medium">Primary color</span><input type="color" className="h-10 w-full rounded-md border bg-background p-1" value={primaryColor} onChange={(event) => setPrimaryColor(event.target.value)} /></label>
            <label className="space-y-1"><span className="text-sm font-medium">Secondary color</span><input type="color" className="h-10 w-full rounded-md border bg-background p-1" value={secondaryColor} onChange={(event) => setSecondaryColor(event.target.value)} /></label>
            <label className="space-y-1"><span className="text-sm font-medium">Background color</span><input type="color" className="h-10 w-full rounded-md border bg-background p-1" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} /></label>
          </div>
        ) : null}
        {step === 4 ? (
          <div className="grid gap-2 sm:grid-cols-2">{featureKeys.map(([key,label]) => (
            <label key={key} className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={features.includes(key)} onChange={(event) => setFeatures((current) => event.target.checked ? [...current,key] : current.filter((item) => item !== key))} />{label}</label>
          ))}</div>
        ) : null}
        {step === 5 ? (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border p-5" style={{ borderTopColor:primaryColor,borderTopWidth:4 }}><Badge>Android preview · Fictional demonstration</Badge><p className="mt-4 text-xl font-bold" style={{color:primaryColor}}>{applicationName || selected?.name}</p><p className="mt-2 text-sm text-muted-foreground">Login · Dashboard · Bottom navigation</p></div>
            <div className="mx-auto w-64 rounded-[2rem] border p-4 text-center" style={{backgroundColor}}><Badge>PWA preview · Fictional demonstration</Badge><p className="mt-6 text-lg font-bold">{shortName || "School"}</p><div className="mt-6 h-24 rounded-md" style={{backgroundColor:primaryColor}} /></div>
          </div>
        ) : null}
        {step === 6 ? (
          <div className="space-y-3 text-sm"><p><span className="font-medium">School:</span> {selected?.name}</p><p><span className="font-medium">Application:</span> {applicationName}</p><p><span className="font-medium">Android:</span> {androidPackage || `com.arclivolabs.school.${selected?.slug.replace(/[^a-z0-9]/gi,"").toLowerCase()}`}</p><p><span className="font-medium">PWA:</span> /app/{selected?.slug}/</p></div>
        ) : null}
        <div className="flex justify-between border-t pt-4">
          <Button variant="outline" onClick={() => setStep((current) => Math.max(1,current-1))} disabled={step === 1}>Back</Button>
          {step < 6 ? <Button onClick={() => {
            if (step === 1 && !selected) return setError("Select a verified school.");
            if (step === 2 && (!applicationName.trim() || !shortName.trim())) return setError("Application name and short name are required.");
            setError(null); setStep((current) => current+1);
          }}>Continue</Button> : <Button onClick={() => void createApplication()} disabled={saving}>{saving ? "Saving..." : "Save and generate configuration"}</Button>}
        </div>
      </CardContent>
    </Card>
  );
}
