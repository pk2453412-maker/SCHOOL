"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input, Label, NativeSelect } from "@arclivo/ui";

export function EmployeeIDCardPreview({
  employeeId,
  employeeName,
  employeeCode,
  designationName,
  branchName,
  schoolName,
}: {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  designationName: string | null;
  branchName: string | null;
  schoolName: string;
}) {
  const [orientation, setOrientation] = useState<"PORTRAIT" | "LANDSCAPE">("LANDSCAPE");
  const [issuedAssetId, setIssuedAssetId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const issue = async () => {
    const res = await fetch(`/api/v1/school/employees/${employeeId}/id-card`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orientation, includeQrCode: true }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error?.message ?? "Failed to issue ID card.");
      return;
    }
    setIssuedAssetId(json.data?.pdfAssetId ?? null);
    setMsg(`Issued ID card ${json.data?.cardNumber} (QR: ${json.data?.qrReferenceCode}).`);
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Employee Identity Card Generator</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="max-w-xs rounded-lg border border-border p-3 shadow-xs">
          <div className="rounded bg-indigo-600 px-2.5 py-1.5 text-center text-white font-semibold">{schoolName}</div>
          <div className="mt-2 space-y-1">
            <p className="font-semibold text-sm">{employeeName}</p>
            <p className="text-muted-foreground">Code: {employeeCode}</p>
            <p className="text-muted-foreground">{designationName ?? "Staff"} · {branchName ?? "Main"}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect value={orientation} onChange={(e) => setOrientation(e.target.value as "PORTRAIT" | "LANDSCAPE")}>
            <option value="LANDSCAPE">Landscape (85.6 × 54 mm)</option>
            <option value="PORTRAIT">Portrait (54 × 85.6 mm)</option>
          </NativeSelect>
          <Button size="sm" onClick={issue}>Issue &amp; Generate Print PDF</Button>
          {issuedAssetId ? (
            <a href={`/api/v1/school/hr/files/${issuedAssetId}`} className="font-medium text-indigo-600 hover:underline">
              Download ID PDF
            </a>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function EmployeeCertificatePreview({
  employeeId,
  employeeName,
  employeeCode,
  schoolName,
}: {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  schoolName: string;
}) {
  const [certType, setCertType] = useState("EXPERIENCE_CERTIFICATE");
  const [signatoryName, setSignatoryName] = useState("Principal");
  const [assetId, setAssetId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const issueCert = async () => {
    const res = await fetch(`/api/v1/school/employees/${employeeId}/certificates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        certificateType: certType,
        signatoryName,
        signatoryTitle: "Authorized Signatory",
        issueImmediately: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error?.message ?? "Certificate generation failed.");
      return;
    }
    setAssetId(json.data?.pdfAssetId ?? null);
    setMsg(`Issued ${json.data?.certificateNumber}. Immutable snapshot archived.`);
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Official HR Certificate &amp; Letter Preview</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <p className="font-semibold text-indigo-600">{schoolName}</p>
          <p className="mt-1 font-medium">{certType.replace(/_/g, " ")}</p>
          <p className="mt-1 text-muted-foreground">Employee: {employeeName} ({employeeCode})</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <Label>Certificate / Letter Type</Label>
            <NativeSelect value={certType} onChange={(e) => setCertType(e.target.value)}>
              <option value="APPOINTMENT_LETTER">Appointment Letter</option>
              <option value="JOINING_LETTER">Joining Letter</option>
              <option value="CONFIRMATION_LETTER">Confirmation Letter</option>
              <option value="EXPERIENCE_CERTIFICATE">Experience Certificate</option>
              <option value="RELIEVING_LETTER">Relieving Letter</option>
              <option value="PROMOTION_LETTER">Promotion Letter</option>
              <option value="SALARY_REVISION_LETTER">Salary Revision Letter</option>
              <option value="EMPLOYMENT_VERIFICATION">Employment Verification</option>
            </NativeSelect>
          </div>
          <div><Label>Signatory Name</Label><Input value={signatoryName} onChange={(e) => setSignatoryName(e.target.value)} /></div>
        </div>
        <div className="flex items-center gap-3">
          <Button size="sm" onClick={issueCert}>Issue Certificate PDF</Button>
          {assetId ? (
            <a href={`/api/v1/school/hr/files/${assetId}`} className="font-medium text-indigo-600 hover:underline">
              Download PDF
            </a>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function EmployeeImportWizard() {
  const [file, setFile] = useState<File | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [stats, setStats] = useState<{ totalRows: number; validRows: number; invalidRows: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const upload = async () => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/v1/school/employees/import", { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error?.message ?? "Import preview failed.");
      return;
    }
    setBatchId(json.data.batchId);
    setStats(json.data);
    setMsg(`Preview ready: ${json.data.validRows} valid row(s), ${json.data.invalidRows} invalid row(s).`);
  };

  const confirmImport = async () => {
    if (!batchId) return;
    const res = await fetch(`/api/v1/school/employees/import/${batchId}`, { method: "POST" });
    const json = await res.json();
    setMsg(res.ok ? `Imported ${json.data?.importedCount ?? 0} employee(s) successfully.` : (json.error?.message ?? "Execution failed."));
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-base font-semibold">Bulk Employee CSV / Excel Import Wizard</CardTitle>
          <p className="text-xs text-muted-foreground">Preserves leading zeros, neutralizes formulas, and validates capacity before importing.</p>
        </div>
        <div className="flex gap-2 text-xs">
          {/* API routes return file attachments, so these must remain native download links. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/api/v1/school/employees/import?format=csv" download className="text-indigo-600 hover:underline">Sample CSV</a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/api/v1/school/employees/import?format=xlsx" download className="text-indigo-600 hover:underline">Sample XLSX</a>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="flex flex-wrap items-center gap-2">
          <input type="file" accept=".csv,.xlsx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <Button size="sm" variant="outline" disabled={!file} onClick={upload}>Upload &amp; Validate</Button>
          {batchId && stats && stats.validRows > 0 ? (
            <Button size="sm" onClick={confirmImport}>Confirm Import ({stats.validRows})</Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function HRReportFilters({
  reports,
}: {
  reports: {
    capacity: { activeStaffCount: number; staffLimit: number | null; activeTeacherCount: number; teacherLimit: number | null };
    byDepartment: Array<{ label: string; count: number }>;
    byCategory: Array<{ label: string; count: number }>;
    byBranch: Array<{ label: string; count: number }>;
    expiringContracts: Array<{ contract_number: string; end_date: string; display_name: string }>;
    pendingDocumentVerifications: number;
    pendingOnboardings: number;
  };
}) {
  const [group, setGroup] = useState<"department" | "category" | "branch">("department");
  const rows = group === "department" ? reports.byDepartment : group === "category" ? reports.byCategory : reports.byBranch;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4 text-xs">
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Active Staff</p><p className="text-xl font-bold">{reports.capacity.activeStaffCount}{reports.capacity.staffLimit !== null ? ` / ${reports.capacity.staffLimit}` : ""}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Active Teachers</p><p className="text-xl font-bold">{reports.capacity.activeTeacherCount}{reports.capacity.teacherLimit !== null ? ` / ${reports.capacity.teacherLimit}` : ""}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Pending Onboarding</p><p className="text-xl font-bold">{reports.pendingOnboardings}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Pending Docs</p><p className="text-xl font-bold">{reports.pendingDocumentVerifications}</p></CardContent></Card>
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base font-semibold">Headcount Distribution</CardTitle>
          <NativeSelect aria-label="Group report by" value={group} onChange={(e) => setGroup(e.target.value as "department" | "category" | "branch")}>
            <option value="department">By Department</option>
            <option value="category">By Category</option>
            <option value="branch">By Branch</option>
          </NativeSelect>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <span className="font-medium">{r.label}</span>
              <Badge variant="outline">{r.count}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function HRDashboard({
  schoolName,
  reports,
  recruitment,
}: {
  schoolName: string;
  reports: Parameters<typeof HRReportFilters>[0]["reports"];
  recruitment: { requisitionsCount: number; totalCandidates: number; scheduledInterviews: number; offersIssuedOrAccepted: number };
}) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Workforce ({schoolName})</p><p className="text-2xl font-bold">{reports.capacity.activeStaffCount}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Teachers</p><p className="text-2xl font-bold">{reports.capacity.activeTeacherCount}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Recruitment Candidates</p><p className="text-2xl font-bold">{recruitment.totalCandidates}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Pending Onboarding</p><p className="text-2xl font-bold">{reports.pendingOnboardings}</p></CardContent></Card>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <Link href="/portal/employees/new" className="rounded-md bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700">Register employee</Link>
        <Link href="/portal/hr/recruitment" className="rounded-md border border-border px-3 py-1.5 font-medium hover:bg-muted">Recruitment pipeline</Link>
        <Link href="/portal/hr/departments" className="rounded-md border border-border px-3 py-1.5 font-medium hover:bg-muted">Departments</Link>
        <Link href="/portal/hr/organization-chart" className="rounded-md border border-border px-3 py-1.5 font-medium hover:bg-muted">Org chart</Link>
        <Link href="/portal/hr/salary-structures" className="rounded-md border border-border px-3 py-1.5 font-medium hover:bg-muted">Salary structures</Link>
        <Link href="/portal/hr/reports" className="rounded-md border border-border px-3 py-1.5 font-medium hover:bg-muted">HR reports</Link>
      </div>
      <HRReportFilters reports={reports} />
    </div>
  );
}
