"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  IdCard,
  Maximize2,
  MessageSquareText,
  Printer,
  QrCode,
  RotateCcw,
} from "lucide-react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentPageHeader,
  StudentSearchInput,
  StudentSection,
  StudentSkeleton,
  StudentTabs,
  useStudentT,
} from "../StudentPrimitives";

interface DocItem {
  id: string;
  title: string;
  category: string;
  status: string;
  createdAt: string;
  downloadHref: string;
  meta: string;
  previewable: boolean;
}

interface OfficialIdCard {
  id: string;
  cardNumber: string;
  status: string;
  qrReferenceCode: string | null;
  orientation: "PORTRAIT" | "LANDSCAPE";
  primaryColorHex: string;
  accentColorHex: string;
  headerText: string;
  footerText: string;
  schoolName: string;
  schoolLogoUrl: string | null;
  studentName: string;
  admissionNumber: string;
  rollNumber: string | null;
  className: string | null;
  sectionName: string | null;
  branchName: string | null;
  academicSession: string | null;
  photoUrl: string | null;
  issuedAt: string;
  expiresAt: string | null;
  hasPdf: boolean;
  pdfUrl: string | null;
}

interface OfficialCertificate {
  id: string;
  certificateNumber: string;
  certificateType: string;
  status: string;
  signatoryName: string | null;
  signatoryTitle: string | null;
  issuedDate: string | null;
  hasPdf: boolean;
  pdfUrl: string | null;
}

interface CertificateRequestRow {
  id: string;
  subject: string;
  description: string;
  status: string;
  resolutionNotes: string | null;
  createdAt: string;
}

interface IdCardPayload {
  idCard: OfficialIdCard | null;
  certificates: OfficialCertificate[];
  certificateRequests: CertificateRequestRow[];
}

function OfficialIdCardPreview({ card, side }: { card: OfficialIdCard; side: "front" | "back" }) {
  const { locale } = useStudentT();
  const [photoErr, setPhotoErr] = useState(false);
  const [logoErr, setLogoErr] = useState(false);

  const initials =
    card.studentName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "ST";

  const classText = [card.className, card.sectionName].filter(Boolean).join(" ") || "—";

  if (side === "back") {
    return (
      <div className="border-border mx-auto w-full max-w-sm overflow-hidden rounded-xl border bg-white text-[#182230] shadow-sm">
        <div
          className="flex items-center justify-between px-4 py-2.5 text-white"
          style={{ backgroundColor: card.accentColorHex || "#0F172A" }}
        >
          <span className="text-xs font-semibold tracking-wide uppercase">
            Official Verification
          </span>
          <span className="text-[11px] tabular-nums opacity-90">#{card.cardNumber}</span>
        </div>
        <div className="space-y-4 p-5 text-center">
          <div className="mx-auto flex size-24 flex-col items-center justify-center rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-2">
            <QrCode className="size-12 text-[#182230]" aria-hidden="true" />
            <span className="mt-1 max-w-full truncate font-mono text-[9px] text-[#667085] tabular-nums">
              {card.qrReferenceCode ?? card.cardNumber}
            </span>
          </div>
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-[#182230]">{card.schoolName}</p>
            {card.branchName ? <p className="text-[#667085]">{card.branchName}</p> : null}
            <p className="pt-1 text-[11px] text-[#667085]">{card.footerText}</p>
          </div>
          <dl className="grid grid-cols-2 gap-2 border-t border-[#E4E7EC] pt-3 text-left text-[11px]">
            <div>
              <dt className="text-[#667085]">Issued</dt>
              <dd className="font-medium text-[#182230] tabular-nums">
                {formatShortDate(card.issuedAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-[#667085]">Valid until</dt>
              <dd className="font-medium text-[#182230] tabular-nums">
                {card.expiresAt ? formatShortDate(card.expiresAt, locale) : "Current session"}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    );
  }

  return (
    <div className="border-border mx-auto w-full max-w-sm overflow-hidden rounded-xl border bg-white text-[#182230] shadow-sm">
      <div
        className="flex items-center gap-2.5 px-4 py-3 text-white"
        style={{ backgroundColor: card.primaryColorHex || "#1D4ED8" }}
      >
        <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded bg-white/15 text-xs font-bold">
          {card.schoolLogoUrl && !logoErr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.schoolLogoUrl}
              alt=""
              className="size-full object-cover"
              onError={() => setLogoErr(true)}
            />
          ) : (
            <span>{card.schoolName.slice(0, 2).toUpperCase()}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm leading-tight font-semibold">{card.headerText}</p>
          <p className="truncate text-[10.5px] opacity-90">
            Student Identity Card{card.academicSession ? ` · ${card.academicSession}` : ""}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-4 p-4">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E4E7EC] bg-[#F1F5F9] text-lg font-semibold text-[#334155]">
          {card.photoUrl && !photoErr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.photoUrl}
              alt={card.studentName}
              className="size-full object-cover"
              onError={() => setPhotoErr(true)}
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="truncate text-base leading-tight font-semibold text-[#182230]">
              {card.studentName}
            </p>
            <p className="text-xs font-medium text-[#475467]">{classText}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <div>
              <dt className="text-[#667085]">Adm. No.</dt>
              <dd className="font-medium text-[#182230] tabular-nums">{card.admissionNumber}</dd>
            </div>
            <div>
              <dt className="text-[#667085]">Roll No.</dt>
              <dd className="font-medium text-[#182230] tabular-nums">{card.rollNumber ?? "—"}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2 text-[10.5px] text-[#667085]">
        <span className="tabular-nums">Card #{card.cardNumber}</span>
        <span className="font-semibold text-[#16865D]">{card.status}</span>
      </div>
    </div>
  );
}

export function StudentDocumentsView() {
  const { t, locale } = useStudentT();
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [idCardData, setIdCardData] = useState<IdCardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const searchParams = useSearchParams();
  const requested = searchParams.get("tab");
  const tab =
    requested === "id-card" ||
    requested === "report-cards" ||
    requested === "certificates" ||
    requested === "personal"
      ? requested
      : "all";
  const [missing, setMissing] = useState<string[]>([]);
  const [requestError, setRequestError] = useState("");
  const setTab = (value: string) => {
    const url = new URL(window.location.href);
    if (value === "all") url.searchParams.delete("tab");
    else url.searchParams.set("tab", value);
    window.history.replaceState(null, "", url);
    setQuery("");
  };
  const [cardSide, setCardSide] = useState<"front" | "back">("front");
  const [fullscreenCard, setFullscreenCard] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certType, setCertType] = useState("Bonafide Certificate");
  const [certReason, setCertReason] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [files, reports, identity] = await Promise.allSettled([
          portalApi.get<{
            documents: Array<{
              id: string;
              title: string;
              category: string;
              status: string;
              createdAt: string;
              fileAssetId: string;
              fileName: string;
            }>;
          }>("/api/v1/school/self-service/student/documents", { signal }),
          portalApi.get<{
            reportCards: Array<{
              id: string;
              issuedAt: string;
              examination: { name: string };
              resultVersion: { isPublished: boolean };
            }>;
          }>("/api/v1/school/self-service/student/report-cards", { signal }),
          portalApi.get<IdCardPayload>("/api/v1/school/self-service/student/id-card", { signal }),
        ]);
        if (signal?.aborted) return;
        const docsRes = files.status === "fulfilled" ? files.value : null;
        const reportCardsRes = reports.status === "fulfilled" ? reports.value : null;
        const idCardRes = identity.status === "fulfilled" ? identity.value : null;
        const unavailable: string[] = [];
        if (!docsRes) unavailable.push("personal");
        if (!reportCardsRes) unavailable.push("report-cards");
        if (!idCardRes) unavailable.push("id-card", "certificates");
        setMissing(unavailable);

        const merged: DocItem[] = [
          ...(reportCardsRes?.reportCards ?? [])
            .filter((rc) => rc.resultVersion.isPublished)
            .map((rc) => ({
              id: `rc-${rc.id}`,
              title: `Report card · ${rc.examination.name}`,
              category: "REPORT_CARD",
              status: "PUBLISHED",
              createdAt: rc.issuedAt.slice(0, 10),
              meta: `Report card · ${formatShortDate(rc.issuedAt, locale)}`,
              downloadHref: `/api/v1/school/self-service/student/report-cards/${encodeURIComponent(rc.id)}/pdf`,
              previewable: true,
            })),
          ...(idCardRes?.certificates ?? [])
            .filter((c) => Boolean(c.pdfUrl))
            .map((cert) => ({
              id: `cert-${cert.id}`,
              title: `${cert.certificateType.replaceAll("_", " ")} (${cert.certificateNumber})`,
              category: "CERTIFICATE",
              status: cert.status,
              createdAt: (cert.issuedDate ?? "").slice(0, 10),
              meta: [
                "Certificate",
                cert.issuedDate ? formatShortDate(cert.issuedDate, locale) : null,
              ]
                .filter(Boolean)
                .join(" · "),
              downloadHref: cert.pdfUrl!,
              previewable: true,
            })),
          ...(docsRes?.documents ?? []).map((d) => ({
            id: `doc-${d.id}`,
            title: d.title,
            category: d.category,
            status: d.status,
            createdAt: d.createdAt.slice(0, 10),
            meta: [d.category.replaceAll("_", " "), formatShortDate(d.createdAt, locale)]
              .filter(Boolean)
              .join(" · "),
            downloadHref: `/api/v1/school/self-service/student/documents/${encodeURIComponent(d.fileAssetId)}`,
            previewable: d.fileName.toLowerCase().endsWith(".pdf"),
          })),
        ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        setDocs(merged);
        setIdCardData(idCardRes);
      } catch (cause) {
        if (signal?.aborted) return;
        setError(cause instanceof Error ? cause.message : "Could not load your documents.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [locale],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const handleRequestCertificate = async (event: FormEvent) => {
    event.preventDefault();
    if (requestBusy || !certReason.trim()) return;
    setRequestBusy(true);
    setRequestError("");
    setNotice(null);
    try {
      await portalApi.post("/api/v1/school/self-service/requests", {
        type: "service_request",
        category: "DOCUMENT_REQUEST",
        subject: `Request: ${certType}`,
        description: certReason.trim(),
        priority: "NORMAL",
      });
      setCertModalOpen(false);
      setCertReason("");
      setNotice("Certificate request submitted to your school office.");
      await load();
    } catch (cause) {
      setRequestError(
        cause instanceof Error ? cause.message : "Could not submit certificate request.",
      );
    } finally {
      setRequestBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs
      .filter((d) => {
        if (tab === "report-cards") return d.category === "REPORT_CARD";
        if (tab === "certificates") return d.category === "CERTIFICATE";
        if (tab === "personal") return d.category !== "REPORT_CARD" && d.category !== "CERTIFICATE";
        return true;
      })
      .filter((d) => (q ? `${d.title} ${d.meta}`.toLowerCase().includes(q) : true));
  }, [docs, tab, query]);

  const certificates = idCardData?.certificates ?? [];
  const certRequests = idCardData?.certificateRequests ?? [];

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("My Documents")}
        subtitle={t("Find your digital ID, report cards and school documents.")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {tab !== "id-card" && tab !== "certificates" ? (
              <StudentSearchInput
                value={query}
                onChange={setQuery}
                placeholder="Search documents..."
                label="Search documents"
                className="w-full sm:w-48"
              />
            ) : null}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setRequestError("");
                setCertModalOpen(true);
              }}
            >
              {t("Request certificate")}
            </Button>
          </div>
        }
      />

      {notice ? (
        <div
          role="status"
          className="text-foreground flex items-center gap-2 rounded-md border border-[var(--success)]/30 bg-[var(--success)]/10 px-3.5 py-2.5 text-sm"
        >
          <CheckCircle2 className="size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <StudentTabs
        label="Document categories"
        value={tab}
        onChange={setTab}
        items={[
          {
            value: "all",
            label: t("All"),
            count: loading || missing.length ? undefined : docs.length,
          },
          { value: "id-card", label: t("Digital ID") },
          {
            value: "certificates",
            label: t("Certificates"),
            count: loading || missing.includes("certificates") ? undefined : certificates.length,
          },
          {
            value: "report-cards",
            label: t("Report Cards"),
            count:
              loading || missing.includes("report-cards")
                ? undefined
                : docs.filter((d) => d.category === "REPORT_CARD").length,
          },
          {
            value: "personal",
            label: t("School files"),
            count:
              loading || missing.includes("personal")
                ? undefined
                : docs.filter((d) => d.category !== "REPORT_CARD" && d.category !== "CERTIFICATE")
                    .length,
          },
        ]}
      />

      {!loading && !error && tab === "all" && missing.length > 0 && docs.length > 0 && (
        <StudentErrorState
          message={t("Some documents could not be loaded.")}
          onRetry={() => void load()}
        />
      )}
      {loading ? (
        <div data-slot="surface" className="border-border bg-card rounded-[10px] border p-5">
          <StudentSkeleton rows={4} />
        </div>
      ) : error ? (
        <StudentErrorState message={error} onRetry={() => void load()} />
      ) : missing.includes(tab) || (tab === "all" && missing.length > 0 && !docs.length) ? (
        <StudentErrorState
          message={t("Some documents could not be loaded.")}
          onRetry={() => void load()}
        />
      ) : tab === "id-card" ? (
        <StudentSection
          title={t("Official Digital Student ID Card")}
          meta={idCardData?.idCard ? `Card #${idCardData.idCard.cardNumber}` : undefined}
        >
          {!idCardData?.idCard ? (
            <StudentEmptyState
              title={t("Digital ID card not issued yet")}
              description={t("Your digital ID will appear here once your school issues it.")}
              action={
                <Link
                  href="/portal/account/requests"
                  className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium"
                >
                  <MessageSquareText className="size-3.5" aria-hidden="true" />
                  {t("Request ID card")}
                </Link>
              }
            />
          ) : (
            <div className="flex flex-col items-center gap-4 py-2">
              <OfficialIdCardPreview card={idCardData.idCard} side={cardSide} />

              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCardSide((s) => (s === "front" ? "back" : "front"))}
                >
                  <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
                  {cardSide === "front" ? "Show verification side" : "Show front"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setFullscreenCard(true)}>
                  <Maximize2 className="mr-1.5 size-3.5" aria-hidden="true" />
                  Full screen
                </Button>
                {idCardData.idCard.pdfUrl ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPreviewDoc({
                          title: `Student ID Card · ${idCardData.idCard!.studentName}`,
                          url: idCardData.idCard!.pdfUrl!,
                        })
                      }
                    >
                      <Eye className="mr-1.5 size-3.5" aria-hidden="true" />
                      Preview PDF
                    </Button>
                    <a
                      href={idCardData.idCard.pdfUrl}
                      className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium"
                    >
                      <Download className="size-3.5" aria-hidden="true" />
                      Download PDF
                    </a>
                  </>
                ) : null}
                <Button size="sm" variant="outline" onClick={() => window.print()}>
                  <Printer className="mr-1.5 size-3.5" aria-hidden="true" />
                  Print
                </Button>
                <Link
                  href="/portal/account/requests"
                  className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium"
                >
                  <IdCard className="size-3.5" aria-hidden="true" />
                  Request correction
                </Link>
              </div>
            </div>
          )}
        </StudentSection>
      ) : tab === "certificates" ? (
        <div className="space-y-5">
          <StudentSection title="Issued certificates" meta={`${certificates.length} issued`}>
            {certificates.length === 0 ? (
              <StudentEmptyState
                title="No certificates issued yet"
                description="Official bonafide, participation, character, and achievement certificates appear here once issued by your school."
              />
            ) : (
              <ul className="divide-border divide-y">
                {certificates.map((cert) => (
                  <li
                    key={cert.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="border-border text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-md border bg-[var(--student-surface-subtle)]">
                        <FileText className="size-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-foreground truncate text-sm font-medium">
                          {cert.certificateType.replaceAll("_", " ")}
                        </p>
                        <p className="text-muted-foreground truncate text-xs">
                          {[
                            `#${cert.certificateNumber}`,
                            cert.issuedDate ? formatShortDate(cert.issuedDate, locale) : null,
                            cert.signatoryName ? `Signed: ${cert.signatoryName}` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusIndicator label={cert.status.toLowerCase()} tone="success" />
                      {cert.pdfUrl ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc({
                                title: `${cert.certificateType.replaceAll("_", " ")} (#${cert.certificateNumber})`,
                                url: cert.pdfUrl!,
                              })
                            }
                            className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium"
                          >
                            <Eye className="size-3.5" aria-hidden="true" />
                            Preview
                          </button>
                          <a
                            href={cert.pdfUrl}
                            className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium"
                          >
                            <Download className="size-3.5" aria-hidden="true" />
                            PDF
                          </a>
                        </>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </StudentSection>

          <StudentSection title="Certificate requests" meta={`${certRequests.length} requests`}>
            {certRequests.length === 0 ? (
              <StudentEmptyState
                title="No certificate requests submitted"
                description="Use 'Request certificate' above to request a bonafide or school-issued certificate."
              />
            ) : (
              <ul className="divide-border divide-y">
                {certRequests.map((req) => (
                  <li key={req.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-foreground text-sm font-medium">{req.subject}</p>
                      <StatusIndicator
                        label={req.status.replaceAll("_", " ").toLowerCase()}
                        tone={
                          req.status === "APPROVED" || req.status === "COMPLETED"
                            ? "success"
                            : req.status === "REJECTED"
                              ? "error"
                              : "warning"
                        }
                      />
                    </div>
                    <p className="text-muted-foreground text-xs">{req.description}</p>
                    {req.resolutionNotes ? (
                      <p className="text-foreground/90 text-xs">
                        School response: {req.resolutionNotes}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </StudentSection>
        </div>
      ) : (
        <StudentSection title="Available documents" meta={`${filtered.length} files`}>
          {filtered.length === 0 ? (
            <StudentEmptyState
              title="No documents available"
              description="Issued report cards, certificates, and verified school files appear here."
            />
          ) : (
            <ul className="divide-border divide-y">
              {filtered.map((doc) => (
                <li
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="border-border text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-md border bg-[var(--student-surface-subtle)]">
                      <FileText className="size-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-foreground truncate text-sm font-medium">{doc.title}</p>
                      <p className="text-muted-foreground truncate text-xs">{doc.meta}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {doc.status === "PUBLISHED" || doc.status === "ISSUED" ? (
                      <StatusIndicator label={doc.status.toLowerCase()} tone="success" />
                    ) : null}
                    {doc.previewable ? (
                      <button
                        type="button"
                        onClick={() => setPreviewDoc({ title: doc.title, url: doc.downloadHref })}
                        className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium"
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        Preview
                      </button>
                    ) : null}
                    <a
                      href={doc.downloadHref}
                      className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium"
                    >
                      <Download className="size-3.5" aria-hidden="true" />
                      Download
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </StudentSection>
      )}

      {/* Fullscreen ID Card Modal */}
      <Dialog open={fullscreenCard} onOpenChange={setFullscreenCard}>
        <DialogContent className="student-theme max-w-md">
          <DialogHeader>
            <DialogTitle>Digital Student ID Card</DialogTitle>
          </DialogHeader>
          {idCardData?.idCard ? (
            <div className="space-y-4">
              <OfficialIdCardPreview card={idCardData.idCard} side={cardSide} />
              <div className="flex justify-center">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCardSide((s) => (s === "front" ? "back" : "front"))}
                >
                  <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
                  Flip card
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Common Protected Document Viewer (official colors preserved) */}
      <Dialog
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
      >
        <DialogContent className="student-theme max-w-4xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-6">{previewDoc?.title}</DialogTitle>
          </DialogHeader>
          {previewDoc ? (
            <div className="space-y-3">
              <iframe
                title={previewDoc.title}
                src={previewDoc.url}
                className="border-border h-[72vh] w-full rounded-md border bg-white"
              />
              <div className="flex justify-end gap-2">
                <a
                  href={previewDoc.url}
                  className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Authorized download
                </a>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Certificate Request Modal */}
      <Dialog
        open={certModalOpen}
        onOpenChange={(open) => {
          if (!requestBusy) setCertModalOpen(open);
        }}
      >
        <DialogContent className="student-theme max-w-md">
          <DialogHeader>
            <DialogTitle>Request Official Certificate</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleRequestCertificate(e)} className="space-y-4 text-sm">
            <label className="grid gap-1 text-xs">
              <span className="text-foreground font-medium">Certificate type</span>
              <select
                disabled={requestBusy}
                value={certType}
                onChange={(e) => setCertType(e.currentTarget.value)}
                className="border-input bg-background text-foreground h-9 rounded-md border px-2.5 text-sm"
              >
                <option>Bonafide Certificate</option>
                <option>Character Certificate</option>
                <option>Participation Certificate</option>
                <option>Achievement Certificate</option>
                <option>Sports Certificate</option>
                <option>Transfer Certificate Enquiry</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              <span className="text-foreground font-medium">Purpose / details</span>
              <textarea
                required
                rows={3}
                disabled={requestBusy}
                maxLength={2000}
                value={certReason}
                onChange={(e) => setCertReason(e.currentTarget.value)}
                placeholder="Explain where this certificate is required..."
                className="border-input bg-background text-foreground w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>
            {requestError && (
              <p role="alert" className="text-destructive">
                {requestError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={requestBusy}
                onClick={() => setCertModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={requestBusy || !certReason.trim()}>
                {requestBusy ? "Submitting…" : "Submit request"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
