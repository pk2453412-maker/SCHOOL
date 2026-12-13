"use client";

import { useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { Button, Card, CardContent, InlineAlert, Input, Label, NativeSelect } from "@arclivo/ui";

export function StudentEditClient({
  student,
}: {
  student: {
    id: string;
    first_name: string;
    middle_name: string | null;
    last_name: string;
    preferred_display_name: string;
    date_of_birth: string | null;
    gender: string | null;
  };
}) {
  const [firstName, setFirstName] = useState(student.first_name);
  const [middleName, setMiddleName] = useState(student.middle_name ?? "");
  const [lastName, setLastName] = useState(student.last_name);
  const [preferredName, setPreferredName] = useState(student.preferred_display_name);
  const [dateOfBirth, setDateOfBirth] = useState(student.date_of_birth ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/v1/school/students/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          middleName: middleName || null,
          lastName,
          preferredName: preferredName || null,
          dateOfBirth: dateOfBirth || null,
        }),
      });
      setMsg(res.ok ? "Student master profile updated." : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardContent className="p-5">
        <form onSubmit={submit} className="space-y-4 text-xs">
          {msg ? <InlineAlert variant="info" title="Update" message={msg} /> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label>First name</Label><Input value={firstName} onChange={(e) => setFirstName(e.target.value)} required /></div>
            <div><Label>Middle name</Label><Input value={middleName} onChange={(e) => setMiddleName(e.target.value)} /></div>
            <div><Label>Last name</Label><Input value={lastName} onChange={(e) => setLastName(e.target.value)} required /></div>
            <div><Label>Preferred display name</Label><Input value={preferredName} onChange={(e) => setPreferredName(e.target.value)} /></div>
            <div><Label>Date of birth</Label><Input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} /></div>
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving..." : "Save Profile Changes"}</Button>
            <Link href={`/portal/students/${student.id}`}><Button type="button" size="sm" variant="outline">Back to Profile</Button></Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function StudentExportsClient({
  branches,
  canViewGuardians,
}: {
  branches: Array<{ id: string; name: string }>;
  canViewGuardians: boolean;
}) {
  const [reportType, setReportType] = useState("DIRECTORY");
  const [format, setFormat] = useState<"CSV" | "XLSX" | "PDF">("CSV");
  const [branchId, setBranchId] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const runExport = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/school/students/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType,
          format,
          branchId: branchId || undefined,
        }),
      });
      const json = (await res.json()) as {
        data?: { fileName: string; mimeType: string; contentBase64: string; rowCount: number };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setStatusMsg(json.error?.message ?? "Export failed.");
        return;
      }
      const bytes = Uint8Array.from(atob(json.data.contentBase64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: json.data.mimeType }));
      const a = document.createElement("a");
      a.href = url;
      a.download = json.data.fileName;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`Exported ${json.data.rowCount} record(s) to ${json.data.fileName} (formula-sanitized & audited).`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-5 text-xs">
        {statusMsg ? <InlineAlert variant="info" title="Export" message={statusMsg} /> : null}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label>Report Dataset</Label>
            <NativeSelect value={reportType} onChange={(e) => setReportType(e.target.value)}>
              <option value="DIRECTORY">Student Directory</option>
              <option value="CLASS_WISE">Class-wise Roster</option>
              <option value="BRANCH_WISE">Branch-wise Roster</option>
              <option value="ADMISSION_RECORDS">Admission Records</option>
              {canViewGuardians ? <option value="GUARDIAN_CONTACTS">Guardian Contact List</option> : null}
              <option value="ENROLLMENT_HISTORY">Enrollment History</option>
              <option value="CERTIFICATES">Certificate Inventory</option>
            </NativeSelect>
          </div>
          <div>
            <Label>Format</Label>
            <NativeSelect value={format} onChange={(e) => setFormat(e.target.value as "CSV" | "XLSX" | "PDF")}>
              <option value="CSV">CSV (UTF-8 Formula Protected)</option>
              <option value="XLSX">Excel (.xlsx OOXML)</option>
              <option value="PDF">Print PDF Report</option>
            </NativeSelect>
          </div>
          <div>
            <Label>Branch Scope</Label>
            <NativeSelect value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">All Authorized Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <Button type="button" size="sm" disabled={busy} onClick={runExport}>
          <Download className="mr-1.5 size-3.5" aria-hidden="true" />
          {busy ? "Generating Export..." : "Generate & Download Private Export"}
        </Button>
      </CardContent>
    </Card>
  );
}
