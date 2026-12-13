"use client";

import { useState } from "react";
import { Check, ExternalLink, Upload, X } from "lucide-react";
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
import { StudentStatus } from "./StudentStatus";

export interface StudentDocItem {
  id: string;
  category: string;
  title: string;
  file_asset_id: string;
  verification_status: string;
  verification_notes: string | null;
  rejection_reason: string | null;
  expires_at: string | null;
  original_filename: string | null;
  mime_type: string | null;
}

export function DocumentVerificationPanel({
  studentId,
  doc,
  canVerify,
  onVerified,
}: {
  studentId: string;
  doc: StudentDocItem;
  canVerify?: boolean;
  onVerified?: () => void;
}) {
  const [notes, setNotes] = useState(doc.verification_notes ?? "");
  const [busy, setBusy] = useState(false);

  const act = async (status: "VERIFIED" | "REJECTED") => {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/school/students/${studentId}/documents`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: doc.id,
          verificationStatus: status,
          verificationNotes: status === "VERIFIED" ? notes || "Reviewed by school staff" : null,
          rejectionReason: status === "REJECTED" ? notes || "Document needs clarification" : null,
        }),
      });
      if (res.ok) onVerified?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-foreground">{doc.title}</span>
          <StudentStatus status={doc.verification_status} />
          <span className="text-[11px] text-muted-foreground">{doc.category}</span>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Private VPS File: {doc.original_filename ?? doc.file_asset_id}
          {doc.verification_notes ? ` · ${doc.verification_notes}` : ""}
          {doc.rejection_reason ? ` · Rejected: ${doc.rejection_reason}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={`/api/v1/school/students/${studentId}/files/${doc.file_asset_id}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Button type="button" size="sm" variant="outline" className="gap-1">
            Preview <ExternalLink className="size-3" aria-hidden="true" />
          </Button>
        </a>
        {canVerify ? (
          <>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Verification note..."
              className="h-8 w-40 text-xs"
            />
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => act("VERIFIED")}>
              <Check className="mr-1 size-3" aria-hidden="true" /> Verify
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => act("REJECTED")}>
              <X className="mr-1 size-3" aria-hidden="true" /> Reject
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function StudentDocumentManager({
  studentId,
  documents,
  canManageDocs = false,
  canVerifyDocs = false,
  onChanged,
}: {
  studentId: string;
  documents: StudentDocItem[];
  canManageDocs?: boolean;
  canVerifyDocs?: boolean;
  onChanged?: () => void;
}) {
  const [category, setCategory] = useState("BIRTH_CERTIFICATE");
  const [title, setTitle] = useState("Birth Certificate");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const form = new FormData();
      form.set("category", category);
      form.set("title", title);
      form.set("file", file);
      const res = await fetch(`/api/v1/school/students/${studentId}/documents`, {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setFeedback(json.error?.message ?? "Upload failed.");
        return;
      }
      setFile(null);
      setFeedback("Stored securely in private school VPS storage.");
      onChanged?.();
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {feedback ? <InlineAlert variant="info" title="Private Document Vault" message={feedback} /> : null}
      {canManageDocs ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Upload Private Student Document or Portrait</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="grid gap-3 text-xs sm:grid-cols-4">
              <div>
                <Label>Category</Label>
                <NativeSelect value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="BIRTH_CERTIFICATE">Birth Certificate</option>
                  <option value="PROFILE_PHOTO">Student Portrait Photo (Private)</option>
                  <option value="REPORT_CARD">Previous Report Card</option>
                  <option value="TRANSFER_CERTIFICATE">Transfer Certificate</option>
                  <option value="IDENTITY">Identity Record</option>
                  <option value="OTHER">Other Document</option>
                </NativeSelect>
              </div>
              <div>
                <Label>Document Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div>
                <Label>File (PDF / JPG / PNG / WEBP)</Label>
                <Input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  required
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" size="sm" disabled={uploading || !file}>
                  <Upload className="mr-1.5 size-3.5" aria-hidden="true" />
                  {uploading ? "Uploading..." : "Upload Privately"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Private Document Records ({documents.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {documents.length === 0 ? (
            <p className="text-xs text-muted-foreground">No private documents uploaded for this student yet.</p>
          ) : (
            documents.map((doc) => (
              <DocumentVerificationPanel
                key={doc.id}
                studentId={studentId}
                doc={doc}
                canVerify={canVerifyDocs}
                onVerified={onChanged}
              />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
