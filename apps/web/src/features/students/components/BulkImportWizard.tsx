"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Download, RefreshCw, Upload } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
} from "@arclivo/ui";

export interface PreviewImportRow {
  rowNumber: number;
  status: "VALID" | "INVALID";
  errors: string[];
  duplicateWarning: string | null;
  normalized: {
    firstName?: string;
    lastName?: string;
    admissionNumber?: string | null;
    className?: string;
  };
}

export function ImportResultsTable({ rows }: { rows: PreviewImportRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Row Validation Preview ({rows.length} rows shown)</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="py-2 pr-3 font-medium">Row</th>
              <th className="py-2 pr-3 font-medium">Student</th>
              <th className="py-2 pr-3 font-medium">Adm #</th>
              <th className="py-2 pr-3 font-medium">Class</th>
              <th className="py-2 pr-3 font-medium">Status</th>
              <th className="py-2 font-medium">Validation / Warnings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.rowNumber}>
                <td className="py-2 pr-3 tabular-nums">{r.rowNumber}</td>
                <td className="py-2 pr-3 font-medium">
                  {r.normalized.firstName} {r.normalized.lastName}
                </td>
                <td className="py-2 pr-3 font-mono">{r.normalized.admissionNumber ?? "Auto"}</td>
                <td className="py-2 pr-3">{r.normalized.className ?? "Unplaced"}</td>
                <td className="py-2 pr-3">
                  {r.status === "VALID" ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" /> Valid
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                      <AlertCircle className="size-3.5" aria-hidden="true" /> Invalid
                    </span>
                  )}
                </td>
                <td className="py-2 text-muted-foreground">
                  {r.errors.length > 0 ? r.errors.join("; ") : r.duplicateWarning ?? "Ready"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

export function BulkImportWizard({
  branches,
  sessions,
}: {
  branches: Array<{ id: string; name: string; code: string }>;
  sessions: Array<{ id: string; name: string; is_locked?: boolean }>;
}) {
  const unlocked = sessions.filter((s) => !s.is_locked);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [sessionId, setSessionId] = useState(unlocked[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    batchId: string;
    totalRows: number;
    validRows: number;
    invalidRows: number;
    capacityExceeded: boolean;
    rejectedFormulasCount: number;
    previewRows: PreviewImportRow[];
  } | null>(null);
  const [execResult, setExecResult] = useState<{
    importedCount: number;
    failedCount: number;
    status: string;
  } | null>(null);

  const handleUploadPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setErrorMsg(null);
    setExecResult(null);
    try {
      const form = new FormData();
      form.set("file", file);
      if (branchId) form.set("branchId", branchId);
      if (sessionId) form.set("academicSessionId", sessionId);
      const res = await fetch("/api/v1/school/students/import", {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as { data?: typeof preview; error?: { message: string } };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Spreadsheet validation failed.");
        return;
      }
      setPreview(json.data);
    } catch {
      setErrorMsg("Network error while uploading spreadsheet preview. Retry when connected.");
    } finally {
      setBusy(false);
    }
  };

  const handleExecute = async (retryFailedOnly = false) => {
    if (!preview) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/school/students/import/${preview.batchId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retryFailedOnly }),
      });
      const json = (await res.json()) as { data?: typeof execResult; error?: { message: string } };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Import batch execution failed.");
        return;
      }
      setExecResult(json.data);
    } catch {
      setErrorMsg("Network error while running import batch. Retry safely using the same batch.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">1. Download Validated Import Template & Upload File</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-2">
            {/* API routes return file attachments, so these must remain native download links. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/v1/school/students/import?template=csv" download>
              <Button type="button" size="sm" variant="outline">
                <Download className="mr-1.5 size-3.5" aria-hidden="true" /> Sample CSV Template
              </Button>
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/v1/school/students/import?template=xlsx" download>
              <Button type="button" size="sm" variant="outline">
                <Download className="mr-1.5 size-3.5" aria-hidden="true" /> Sample Excel (.xlsx) Template
              </Button>
            </a>
          </div>

          {errorMsg ? <InlineAlert variant="error" title="Import Error" message={errorMsg} /> : null}

          <form onSubmit={handleUploadPreview} className="grid gap-3 sm:grid-cols-4">
            <div>
              <Label>Default Branch</Label>
              <NativeSelect value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <Label>Default Session</Label>
              <NativeSelect value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
                {unlocked.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <Label>CSV or Excel (.xlsx)</Label>
              <Input type="file" accept=".csv,.xlsx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
            </div>
            <div className="flex items-end">
              <Button type="submit" size="sm" disabled={busy || !file}>
                <Upload className="mr-1.5 size-3.5" aria-hidden="true" /> Validate & Preview
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {preview ? (
        <Card>
          <CardContent className="space-y-3 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="font-medium text-foreground">
                  Batch {preview.batchId.slice(0, 8)} · {preview.validRows} valid / {preview.invalidRows} invalid ({preview.totalRows} total)
                </p>
                <p className="text-muted-foreground">
                  Leading zeros preserved; {preview.rejectedFormulasCount} formula cell(s) stripped; no active logins auto-created.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={busy || preview.validRows === 0 || preview.capacityExceeded || Boolean(execResult && execResult.failedCount === 0)}
                  onClick={() => handleExecute(false)}
                >
                  Confirm & Import {preview.validRows} Student(s)
                </Button>
                {execResult && execResult.failedCount > 0 ? (
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => handleExecute(true)}>
                    <RefreshCw className="mr-1.5 size-3.5" aria-hidden="true" /> Retry Failed Rows
                  </Button>
                ) : null}
              </div>
            </div>
            {preview.capacityExceeded ? (
              <InlineAlert
                variant="warning"
                title="Capacity Quota Reached"
                message="Your remaining subscription student limit is below the valid row count."
              />
            ) : null}
            {execResult ? (
              <InlineAlert
                variant="success"
                title="Import Batch Processed"
                message={`Imported ${execResult.importedCount} student(s). Failed: ${execResult.failedCount}. Status: ${execResult.status}.`}
              />
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {preview ? <ImportResultsTable rows={preview.previewRows} /> : null}
    </div>
  );
}
