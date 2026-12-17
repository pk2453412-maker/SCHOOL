"use client";

import { BadgeCheck, Download, QrCode, School, ShieldOff } from "lucide-react";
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
  const initials = studentName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "ST";
  const cardWidth = orientation === "PORTRAIT" ? "min(100%, 260px)" : "min(100%, 420px)";

  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <div className="w-full" style={{ maxWidth: cardWidth }}>
        <div
          aria-label={`${studentName} student identity card preview`}
          className="relative isolate aspect-[54/85.6] w-full overflow-hidden rounded-[1.15rem] border border-slate-200 bg-white text-slate-950 shadow-xl shadow-slate-950/10"
          style={{
            aspectRatio: orientation === "PORTRAIT" ? "54 / 85.6" : "85.6 / 54",
            background: `linear-gradient(180deg, ${primaryColorHex} 0%, ${primaryColorHex} 34%, #ffffff 34%, #f8fafc 100%)`,
          }}
        >
          <div className="pointer-events-none absolute -right-10 top-8 -z-10 size-36 rounded-full border border-white/15 bg-white/10" />
          <div className="pointer-events-none absolute -left-12 top-20 -z-10 size-28 rounded-full border border-white/10" />
          <div className="flex h-full flex-col p-[7%]">
            <div className="flex min-w-0 items-center gap-2.5 text-white">
              <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/25 bg-white/15">
                <School className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="line-clamp-2 text-[clamp(9px,3.2vw,12px)] font-bold uppercase leading-tight tracking-wide">
                  {schoolName}
                </p>
                <p className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.18em] text-white/75">
                  Student identity
                </p>
              </div>
            </div>

            <div className="mt-[9%] flex min-w-0 items-center gap-3">
              <div
                className="grid size-14 shrink-0 place-items-center rounded-2xl border-2 bg-white text-lg font-bold shadow-sm"
                style={{ color: primaryColorHex, borderColor: `${primaryColorHex}35` }}
                aria-hidden="true"
              >
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Student
                </p>
                <p className="mt-1 line-clamp-2 text-sm font-bold leading-tight text-slate-950">
                  {studentName}
                </p>
                <p className="mt-1 truncate font-mono text-[10px] text-slate-500">
                  {admissionNumber}
                </p>
              </div>
            </div>

            <div className="mt-auto space-y-3 pt-4">
              <div className="rounded-xl border border-slate-200/80 bg-white/90 p-2.5 shadow-sm">
                <p className="text-[8px] font-semibold uppercase tracking-[0.15em] text-slate-500">
                  Class / placement
                </p>
                <p className="mt-1 truncate text-xs font-semibold text-slate-900">
                  {classSection || "Pending placement"}
                </p>
              </div>

              <div className="flex items-end justify-between gap-2 border-t border-slate-200 pt-2.5">
                <div className="min-w-0">
                  <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Card number
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] font-bold text-slate-900">
                    {card?.card_number ?? "Preview"}
                  </p>
                </div>
                {card ? (
                  <div className="flex min-w-0 items-center gap-1.5 text-right">
                    <QrCode className="size-4 shrink-0" style={{ color: primaryColorHex }} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-slate-500">
                        Verify
                      </p>
                      <p className="truncate font-mono text-[9px] font-semibold text-slate-800">
                        {card.qr_reference_code}
                      </p>
                    </div>
                  </div>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-[8px] font-semibold uppercase tracking-wide text-slate-500">
                    Draft
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          {orientation === "PORTRAIT" ? "54 × 85.6 mm · Portrait" : "85.6 × 54 mm · Landscape"}
        </p>
      </div>

      <Card className="min-w-0">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-foreground">ID card controls</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Card PDF is sized to the card itself. Bulk generation remains an A4 print sheet.
              </p>
            </div>
            {card ? (
              <Badge variant="outline" className="shrink-0 gap-1">
                <BadgeCheck className="size-3.5" aria-hidden="true" />
                {card.status}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {onGenerate ? (
              <Button type="button" size="sm" onClick={onGenerate}>
                Issue card & download PDF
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
                <ShieldOff className="mr-1 size-3.5" aria-hidden="true" /> Revoke card
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
