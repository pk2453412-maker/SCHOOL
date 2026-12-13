"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
} from "@arclivo/ui";

export function AdmissionApplicationViewer({
  application,
  branches,
  sessions,
  canConvert,
}: {
  application: {
    id: string;
    referenceNumber: string;
    studentName: string;
    dateOfBirth: string | null;
    applyingClass: string;
    academicSession: string;
    guardianName: string;
    relationship: string;
    guardianPhone: string;
    guardianEmail: string | null;
    addressSummary: string;
    status: string;
    enrollmentConverted: boolean;
    submittedAt: string;
    documents: Array<{ id: string; label: string; fileAssetId: string }>;
  };
  branches: Array<{ id: string; name: string; code: string }>;
  sessions: Array<{ id: string; name: string; is_locked?: boolean }>;
  canConvert: boolean;
}) {
  const unlockedSessions = sessions.filter((s) => !s.is_locked);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [academicSessionId, setAcademicSessionId] = useState(unlockedSessions[0]?.id ?? "");
  const [intendedClass, setIntendedClass] = useState(application.applyingClass);
  const [intendedSection, setIntendedSection] = useState("A");
  const [assignPlacementNow, setAssignPlacementNow] = useState(true);
  const [confirmDuplicateOverride, setConfirmDuplicateOverride] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [convertedResult, setConvertedResult] = useState<{ studentId: string; admissionNumber: string } | null>(null);

  const handleConvert = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/school/admissions/${application.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          academicSessionId,
          intendedClass,
          intendedSection: intendedSection || null,
          assignPlacementNow,
          confirmDuplicateOverride,
        }),
      });
      const json = (await res.json()) as {
        data?: { studentId: string; admissionNumber: string };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Conversion failed.");
        return;
      }
      setConvertedResult(json.data);
    } catch {
      setErrorMsg("Network error while converting admission application.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">
              Application {application.referenceNumber} · {application.studentName}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Submitted {application.submittedAt.slice(0, 10)} · Target class {application.applyingClass}
            </p>
          </div>
          <Badge variant="outline">{application.status.replace(/_/g, " ")}</Badge>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs sm:grid-cols-2">
          <div><span className="text-muted-foreground">Applicant Name:</span> <strong>{application.studentName}</strong></div>
          <div><span className="text-muted-foreground">Date of Birth:</span> {application.dateOfBirth ?? "Not provided"}</div>
          <div><span className="text-muted-foreground">Guardian:</span> {application.guardianName} ({application.relationship})</div>
          <div><span className="text-muted-foreground">Contact:</span> {application.guardianPhone} {application.guardianEmail ? `· ${application.guardianEmail}` : ""}</div>
          <div className="sm:col-span-2"><span className="text-muted-foreground">Address:</span> {application.addressSummary}</div>
          <div className="sm:col-span-2">
            <span className="font-medium text-foreground">Uploaded Application Documents ({application.documents.length})</span>
            {application.documents.length === 0 ? (
              <p className="text-muted-foreground">No attachment records submitted with this application.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {application.documents.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-2 text-muted-foreground">
                    <FileCheck className="size-3.5 text-primary" aria-hidden="true" />
                    <span>{doc.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      {errorMsg ? <InlineAlert variant="error" title="Conversion Blocked" message={errorMsg} /> : null}

      {convertedResult || application.enrollmentConverted ? (
        <Card className="border-emerald-200 dark:border-emerald-900">
          <CardContent className="flex items-center justify-between gap-3 p-4 text-xs">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <span>
                Application atomically converted into a permanent student record
                {convertedResult ? ` (${convertedResult.admissionNumber})` : ""}. Original application snapshot preserved.
              </span>
            </div>
            {convertedResult ? (
              <Link href={`/portal/students/${convertedResult.studentId}`}>
                <Button size="sm">Open Student Record</Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Convert Approved Application into Student Record</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {application.status !== "ACCEPTED_FOR_NEXT_STEP" ? (
              <InlineAlert
                variant="warning"
                title="Approval Required"
                message={`Application is currently ${application.status}. Mark it ACCEPTED_FOR_NEXT_STEP in CMS Admissions review before converting.`}
              />
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Assign Branch</Label>
                <NativeSelect value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label>Academic Session</Label>
                <NativeSelect value={academicSessionId} onChange={(e) => setAcademicSessionId(e.target.value)}>
                  {unlockedSessions.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label>Enrollment Class</Label>
                <Input value={intendedClass} onChange={(e) => setIntendedClass(e.target.value)} />
              </div>
              <div>
                <Label>Section (optional)</Label>
                <Input value={intendedSection} onChange={(e) => setIntendedSection(e.target.value)} />
              </div>
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2">
                <Checkbox checked={assignPlacementNow} onCheckedChange={(v) => setAssignPlacementNow(Boolean(v))} />
                Assign active placement immediately
              </label>
              <label className="flex items-center gap-2">
                <Checkbox checked={confirmDuplicateOverride} onCheckedChange={(v) => setConfirmDuplicateOverride(Boolean(v))} />
                Confirm distinct identity if duplicate warning triggers
              </label>
            </div>
            <Button
              type="button"
              disabled={!canConvert || submitting || application.status !== "ACCEPTED_FOR_NEXT_STEP"}
              onClick={handleConvert}
            >
              {submitting ? "Converting Application..." : "Convert to Permanent Student"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
