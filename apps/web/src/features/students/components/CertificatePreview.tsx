"use client";

import { CheckCircle2, Download, FileText, RefreshCw, XCircle } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { StudentStatus } from "./StudentStatus";

export function CertificatePreview({
  studentId,
  certificate,
  onAction,
}: {
  studentId: string;
  certificate: {
    id: string;
    certificate_type: string;
    certificate_number: string;
    status: string;
    signatory_name: string;
    signatory_title: string;
    issued_date?: string | null;
    pdf_file_asset_id?: string | null;
  };
  onAction?: (certificateId: string, action: "APPROVE" | "ISSUE" | "CANCEL" | "REISSUE") => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-2">
          <FileText className="size-4 text-primary" aria-hidden="true" />
          <CardTitle className="text-sm font-medium">
            {certificate.certificate_type.replace(/_/g, " ")} — {certificate.certificate_number}
          </CardTitle>
        </div>
        <StudentStatus status={certificate.status} />
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <p className="text-muted-foreground">
          Signatory: {certificate.signatory_title}
          {certificate.signatory_name ? ` (${certificate.signatory_name})` : ""}
          {certificate.issued_date ? ` · Issued ${String(certificate.issued_date).slice(0, 10)}` : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          {certificate.status === "DRAFT" && onAction ? (
            <Button type="button" size="sm" variant="outline" onClick={() => onAction(certificate.id, "APPROVE")}>
              <CheckCircle2 className="mr-1.5 size-3.5" aria-hidden="true" /> Approve Draft
            </Button>
          ) : null}
          {certificate.status === "APPROVED" && onAction ? (
            <Button type="button" size="sm" onClick={() => onAction(certificate.id, "ISSUE")}>
              Issue Immutable PDF
            </Button>
          ) : null}
          {certificate.pdf_file_asset_id ? (
            <a
              href={`/api/v1/school/students/${studentId}/files/${certificate.pdf_file_asset_id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button type="button" size="sm" variant="outline">
                <Download className="mr-1.5 size-3.5" aria-hidden="true" /> Open Certificate PDF
              </Button>
            </a>
          ) : null}
          {(certificate.status === "ISSUED" || certificate.status === "CANCELLED") && onAction ? (
            <Button type="button" size="sm" variant="outline" onClick={() => onAction(certificate.id, "REISSUE")}>
              <RefreshCw className="mr-1.5 size-3.5" aria-hidden="true" /> Supersede & Reissue
            </Button>
          ) : null}
          {(certificate.status === "DRAFT" || certificate.status === "APPROVED" || certificate.status === "ISSUED") && onAction ? (
            <Button type="button" size="sm" variant="ghost" onClick={() => onAction(certificate.id, "CANCEL")}>
              <XCircle className="mr-1.5 size-3.5" aria-hidden="true" /> Cancel
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
