"use client";

import { Download, QrCode, ShieldOff } from "lucide-react";
import { Badge, Button, Card, CardContent } from "@arclivo/ui";

export function StudentIDCardPreview({
  studentId,
  studentName,
  admissionNumber,
  classSection,
  schoolName,
  orientation = "PORTRAIT",
  primaryColorHex = "#4F46E5",
  card,
  onGenerate,
  onRevoke,
}: {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  classSection: string;
  schoolName: string;
  orientation?: "PORTRAIT" | "LANDSCAPE";
  primaryColorHex?: string;
  card?: {
    id: string;
    card_number: string;
    qr_reference_code: string;
    status: string;
    pdf_file_asset_id?: string | null;
    issued_at?: string;
    expires_at?: string | null;
  } | null;
  onGenerate?: () => void;
  onRevoke?: (cardId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div
        className={`overflow-hidden rounded-xl border border-border bg-white text-slate-900 shadow-xs dark:bg-zinc-900 dark:text-zinc-50 ${
          orientation === "PORTRAIT" ? "w-60" : "w-80"
        }`}
      >
        <div className="px-4 py-2.5 text-center text-white" style={{ backgroundColor: primaryColorHex }}>
          <p className="text-xs font-bold uppercase tracking-wide">{schoolName}</p>
          <p className="text-[10px] opacity-90">Student Identity Card</p>
        </div>
        <div className="space-y-2 p-4 text-xs">
          <p className="text-sm font-semibold">{studentName}</p>
          <p className="text-muted-foreground">Adm #: <span className="font-mono text-foreground">{admissionNumber}</span></p>
          <p className="text-muted-foreground">Placement: {classSection}</p>
          {card ? (
            <div className="flex items-center justify-between pt-2 border-t border-border text-[11px]">
              <span className="font-mono">{card.card_number}</span>
              <span className="flex items-center gap-1 text-primary">
                <QrCode className="size-3.5" aria-hidden="true" /> {card.qr_reference_code}
              </span>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">Draft preview — residential address excluded by default.</p>
          )}
        </div>
      </div>

      <Card className="flex-1">
        <CardContent className="space-y-3 p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-foreground">ID Card Issuance Controls</span>
            {card ? <Badge variant="outline">{card.status}</Badge> : null}
          </div>
          <p className="text-muted-foreground">
            QR verification embeds only an unpredictable revocable reference code; public checks return only minimal validity without exposing private contact details.
          </p>
          <div className="flex flex-wrap gap-2">
            {onGenerate ? (
              <Button type="button" size="sm" onClick={onGenerate}>
                Issue & Render Print PDF
              </Button>
            ) : null}
            {card?.pdf_file_asset_id ? (
              <a
                href={`/api/v1/school/students/${studentId}/files/${card.pdf_file_asset_id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button type="button" size="sm" variant="outline">
                  <Download className="mr-1.5 size-3.5" aria-hidden="true" /> Download PDF
                </Button>
              </a>
            ) : null}
            {card && card.status === "ACTIVE" && onRevoke ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => onRevoke(card.id)}>
                <ShieldOff className="mr-1 size-3.5" aria-hidden="true" /> Revoke QR
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
