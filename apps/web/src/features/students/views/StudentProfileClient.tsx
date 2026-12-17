"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardContent, InlineAlert } from "@arclivo/ui";
import { StudentProfile } from "../components/StudentProfile";
import { StudentIDCardPreview } from "../components/StudentIDCardPreview";
import { CertificatePreview } from "../components/CertificatePreview";
import { StudentReportFilters } from "../components/StudentReportFilters";

export function StudentProfileClient({
  schoolName,
  profileData,
  branches,
  sessions,
  permissions,
}: Parameters<typeof StudentProfile>[0]) {
  const router = useRouter();
  return (
    <StudentProfile
      schoolName={schoolName}
      profileData={profileData}
      branches={branches}
      sessions={sessions}
      permissions={permissions}
      onReload={() => router.refresh()}
    />
  );
}

export function StudentIdCardsClient({
  schoolName,
  cards,
  students,
}: {
  schoolName: string;
  cards: Array<{
    id: string;
    student_id: string;
    preferred_display_name: string;
    admission_number: string;
    card_number: string;
    qr_reference_code: string;
    status: string;
    pdf_file_asset_id: string | null;
  }>;
  students: Array<{ id: string; preferred_display_name: string; admission_number: string; class_name?: string | null }>;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(students[0]?.id ?? "");
  const [orientation, setOrientation] = useState<"PORTRAIT" | "LANDSCAPE">("PORTRAIT");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const generateBatch = async (ids: string[]) => {
    if (ids.length === 0) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/v1/school/students/id-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "GENERATE_BULK", studentIds: ids, orientation }),
      });
      const json = (await res.json()) as {
        data?: { cards: Array<{ cardNumber: string }>; combinedPdfBase64: string; fileName: string };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setMsg(json.error?.message ?? "Failed to generate ID cards.");
        return;
      }
      const bytes = Uint8Array.from(atob(json.data.combinedPdfBase64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = json.data.fileName;
      a.click();
      URL.revokeObjectURL(url);
      setMsg(
        ids.length === 1
          ? `Generated card-size PDF for ${json.data.cards[0]?.cardNumber ?? "the student"}.`
          : `Generated an A4 print sheet with ${json.data.cards.length} ID cards.`,
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {msg ? <InlineAlert variant="info" title="ID Card Generator" message={msg} /> : null}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4 sm:p-5">
          <label className="grid min-w-[220px] flex-1 gap-1.5 text-xs font-medium text-foreground">
            Student
            <select
              aria-label="Select student for single ID card"
              className="h-10 rounded-md border border-border bg-card px-3 text-sm"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.preferred_display_name} ({s.admission_number})
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-[175px] gap-1.5 text-xs font-medium text-foreground">
            Card orientation
            <select
              aria-label="Card orientation"
              className="h-10 rounded-md border border-border bg-card px-3 text-sm"
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as "PORTRAIT" | "LANDSCAPE")}
            >
              <option value="PORTRAIT">Portrait · 54 × 85.6 mm</option>
              <option value="LANDSCAPE">Landscape · 85.6 × 54 mm</option>
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy || !selectedId} onClick={() => generateBatch([selectedId])}>
              {busy ? "Generating…" : "Generate card PDF"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || students.length === 0}
              onClick={() => generateBatch(students.slice(0, 20).map((s) => s.id))}
            >
              Bulk print sheet ({Math.min(20, students.length)})
            </Button>
          </div>
        </CardContent>
      </Card>

      <section className="space-y-4" aria-labelledby="issued-id-cards-heading">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="issued-id-cards-heading" className="text-base font-semibold text-foreground">
              Issued ID cards
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Individual PDFs use the card dimensions; only bulk print sheets use A4 paper.
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">
            {cards.length} {cards.length === 1 ? "card" : "cards"}
          </span>
        </div>

        {cards.length > 0 ? (
          <div className="space-y-5">
            {cards.map((c) => (
              <StudentIDCardPreview
                key={c.id}
                studentId={c.student_id}
                studentName={c.preferred_display_name}
                admissionNumber={c.admission_number}
                classSection={
                  students.find((student) => student.id === c.student_id)?.class_name ?? "Pending placement"
                }
                schoolName={schoolName}
                card={c}
              />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-6 text-sm text-muted-foreground">
              No ID cards have been issued yet. Choose a student above to preview and create the first card.
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}

export function StudentCertificatesClient({
  certificates,
  students,
}: {
  certificates: Array<{
    id: string;
    student_id: string;
    preferred_display_name: string;
    admission_number: string;
    certificate_type: string;
    certificate_number: string;
    status: string;
    signatory_name: string;
    signatory_title: string;
    issued_date: string | null;
    pdf_file_asset_id: string | null;
  }>;
  students: Array<{ id: string; preferred_display_name: string; admission_number: string }>;
}) {
  const router = useRouter();
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [certificateType, setCertificateType] = useState("BONAFIDE");
  const [signatoryTitle, setSignatoryTitle] = useState("Principal");
  const [busy, setBusy] = useState(false);

  const createDraft = async () => {
    if (!studentId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/school/students/${studentId}/certificates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ certificateType, signatoryTitle }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const act = async (certificateId: string, action: "APPROVE" | "ISSUE" | "CANCEL" | "REISSUE") => {
    const res = await fetch("/api/v1/school/students/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certificateId, action }),
    });
    if (res.ok) router.refresh();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4 text-xs">
          <select
            aria-label="Student"
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.preferred_display_name} ({s.admission_number})</option>
            ))}
          </select>
          <select
            aria-label="Certificate type"
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
            value={certificateType}
            onChange={(e) => setCertificateType(e.target.value)}
          >
            <option value="BONAFIDE">Bonafide Certificate</option>
            <option value="TRANSFER">Transfer Certificate</option>
            <option value="SCHOOL_LEAVING">School Leaving Certificate</option>
            <option value="ENROLLMENT_CONFIRMATION">Enrollment Confirmation</option>
            <option value="CHARACTER">Character Certificate</option>
            <option value="STUDY">Study Certificate</option>
          </select>
          <input
            aria-label="Signatory title"
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
            value={signatoryTitle}
            onChange={(e) => setSignatoryTitle(e.target.value)}
          />
          <Button size="sm" disabled={busy || !studentId} onClick={createDraft}>
            Create Draft Certificate
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {certificates.map((cert) => (
          <CertificatePreview
            key={cert.id}
            studentId={cert.student_id}
            certificate={cert}
            onAction={act}
          />
        ))}
      </div>
    </div>
  );
}

export function StudentReportsClient({
  initialReport,
  branches,
}: {
  initialReport: {
    reportKey: string;
    summary: {
      activeStudents: number;
      totalHistoricalStudents: number;
      pendingPlacementCount: number;
      missingDocumentsCount: number;
      verifiedGuardianAccountsCount: number;
      convertedApplicationsCount: number;
    };
    breakdowns: {
      byClass: Array<{ className: string; count: number }>;
      byBranch: Array<{ branchName: string; count: number }>;
    };
    rows: Array<Record<string, unknown>>;
  };
  branches: Array<{ id: string; name: string }>;
}) {
  const [report, setReport] = useState(initialReport);
  const [reportKey, setReportKey] = useState(initialReport.reportKey);
  const [branchId, setBranchId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const refresh = async (next: { reportKey?: string; branchId?: string; fromDate?: string; toDate?: string }) => {
    const rk = next.reportKey ?? reportKey;
    const bid = next.branchId ?? branchId;
    const fd = next.fromDate ?? fromDate;
    const td = next.toDate ?? toDate;
    setReportKey(rk);
    setBranchId(bid);
    setFromDate(fd);
    setToDate(td);
    const sp = new URLSearchParams({ reportKey: rk });
    if (bid) sp.set("branchId", bid);
    if (fd) sp.set("fromDate", fd);
    if (td) sp.set("toDate", td);
    const res = await fetch(`/api/v1/school/students/analytics?${sp.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as { data?: typeof report };
      if (json.data) setReport(json.data);
    }
  };

  const downloadExport = async (format: "CSV" | "XLSX" | "PDF") => {
    const res = await fetch("/api/v1/school/students/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportType: "DIRECTORY",
        format,
        branchId: branchId || undefined,
      }),
    });
    const json = (await res.json()) as { data?: { fileName: string; mimeType: string; contentBase64: string } };
    if (res.ok && json.data) {
      const bytes = Uint8Array.from(atob(json.data.contentBase64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: json.data.mimeType }));
      const link = document.createElement("a");
      link.href = url;
      link.download = json.data.fileName;
      link.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="space-y-4">
      <StudentReportFilters
        reportKey={reportKey}
        branchId={branchId}
        fromDate={fromDate}
        toDate={toDate}
        branches={branches}
        onChange={refresh}
        onDownload={downloadExport}
      />

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="p-3"><p className="text-[11px] text-muted-foreground">Active Students</p><p className="text-xl font-semibold tabular-nums">{report.summary.activeStudents}</p></Card>
        <Card className="p-3"><p className="text-[11px] text-muted-foreground">All Records</p><p className="text-xl font-semibold tabular-nums">{report.summary.totalHistoricalStudents}</p></Card>
        <Card className="p-3"><p className="text-[11px] text-muted-foreground">Converted Apps</p><p className="text-xl font-semibold tabular-nums">{report.summary.convertedApplicationsCount}</p></Card>
        <Card className="p-3"><p className="text-[11px] text-muted-foreground">Pending Placement</p><p className="text-xl font-semibold tabular-nums">{report.summary.pendingPlacementCount}</p></Card>
        <Card className="p-3"><p className="text-[11px] text-muted-foreground">Missing / Pending Docs</p><p className="text-xl font-semibold tabular-nums">{report.summary.missingDocumentsCount}</p></Card>
        <Card className="p-3"><p className="text-[11px] text-muted-foreground">Guardian Logins</p><p className="text-xl font-semibold tabular-nums">{report.summary.verifiedGuardianAccountsCount}</p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 text-xs">
          <p className="mb-2 font-medium">Class Breakdown</p>
          {report.breakdowns.byClass.map((c) => (
            <div key={c.className} className="flex justify-between border-b border-border py-1.5 last:border-0">
              <span>{c.className}</span>
              <span className="font-semibold tabular-nums">{c.count}</span>
            </div>
          ))}
        </Card>
        <Card className="p-4 text-xs">
          <p className="mb-2 font-medium">Branch Breakdown</p>
          {report.breakdowns.byBranch.map((b) => (
            <div key={b.branchName} className="flex justify-between border-b border-border py-1.5 last:border-0">
              <span>{b.branchName}</span>
              <span className="font-semibold tabular-nums">{b.count}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
