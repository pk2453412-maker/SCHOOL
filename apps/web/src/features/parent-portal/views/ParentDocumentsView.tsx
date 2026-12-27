"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  ReceiptText,
  Search,
} from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import { formatParentDate, formatParentMoney } from "../parent-portal-config";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type UnifiedDocsPayload = {
  studentId: string;
  idCard: {
    id: string;
    cardNumber: string;
    status: string;
    studentName: string;
    admissionNumber: string;
    className: string | null;
    sectionName: string | null;
    rollNumber: string | null;
    schoolName: string;
    issuedAt: string;
    expiresAt: string | null;
    hasPdf: boolean;
    pdfUrl: string | null;
  } | null;
  certificates: Array<{
    id: string;
    title: string;
    certificateType: string;
    certificateNumber: string;
    issuedAt: string;
    pdfUrl: string | null;
  }>;
  reportCards: Array<{
    id: string;
    title: string;
    issuedAt: string;
    pdfUrl: string;
  }>;
  admitCards: Array<{
    id: string;
    title: string;
    issuedAt: string;
    pdfUrl: string;
  }>;
  feeReceipts: Array<{
    id: string;
    title: string;
    amountMinor: string;
    issuedAt: string;
    pdfUrl: string;
  }>;
  documents: Array<{
    id: string;
    title: string;
    category: string;
    createdAt: string;
    fileAssetId: string;
    mimeType: string;
    downloadUrl: string;
  }>;
};

type DocCategory = "ALL" | "IDENTITY" | "ACADEMICS" | "CERTIFICATES" | "FINANCE" | "SCHOOL";

export function ParentDocumentsView() {
  const { t, locale } = useParentT();
  const { activeChild } = useParentContext();
  const [data, setData] = useState<UnifiedDocsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [category, setCategory] = useState<DocCategory>("ALL");
  const [search, setSearch] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild || !activeChild.permissions.documents) {
      void Promise.resolve().then(() => {
        if (signal.aborted) return;
        setData(null);
        setLoading(false);
        setError(false);
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      portalApi
        .get<UnifiedDocsPayload>(
          `/api/v1/school/self-service/parent/documents?studentId=${encodeURIComponent(activeChild.id)}`,
          { signal },
        )
        .then((payload) => {
          if (!signal.aborted) {
            setData(payload);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setData(null);
            setError(true);
            setLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, reloadTick]);

  const flatRows = useMemo(() => {
    if (!data) return [];
    const list: Array<{
      id: string;
      category: Exclude<DocCategory, "ALL">;
      title: string;
      meta: string;
      date: string;
      url: string | null;
      icon: "cert" | "report" | "admit" | "receipt" | "doc";
    }> = [];

    for (const c of data.certificates) {
      list.push({
        id: `cert-${c.id}`,
        category: "CERTIFICATES",
        title: c.title,
        meta: `Issued ${formatParentDate(c.issuedAt, locale)}`,
        date: c.issuedAt,
        url: c.pdfUrl,
        icon: "cert",
      });
    }
    for (const rc of data.reportCards) {
      list.push({
        id: `rc-${rc.id}`,
        category: "ACADEMICS",
        title: rc.title,
        meta: `Issued ${formatParentDate(rc.issuedAt, locale)}`,
        date: rc.issuedAt,
        url: rc.pdfUrl,
        icon: "report",
      });
    }
    for (const ac of data.admitCards) {
      list.push({
        id: `ac-${ac.id}`,
        category: "ACADEMICS",
        title: ac.title,
        meta: `Issued ${formatParentDate(ac.issuedAt, locale)}`,
        date: ac.issuedAt,
        url: ac.pdfUrl,
        icon: "admit",
      });
    }
    for (const r of data.feeReceipts) {
      list.push({
        id: `rec-${r.id}`,
        category: "FINANCE",
        title: r.title,
        meta: `${formatParentMoney(BigInt(r.amountMinor || "0"))} · ${formatParentDate(r.issuedAt, locale)}`,
        date: r.issuedAt,
        url: r.pdfUrl,
        icon: "receipt",
      });
    }
    for (const d of data.documents) {
      list.push({
        id: `doc-${d.id}`,
        category: "SCHOOL",
        title: d.title,
        meta: `${d.category.replace(/_/g, " ")} · ${formatParentDate(d.createdAt, locale)}`,
        date: d.createdAt,
        url: d.downloadUrl,
        icon: "doc",
      });
    }

    const q = search.trim().toLowerCase();
    return list
      .filter((row) => (category === "ALL" ? true : row.category === category))
      .filter((row) => (!q ? true : `${row.title} ${row.meta}`.toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [category, data, locale, search]);

  if (!activeChild || !activeChild.permissions.documents) {
    return (
      <div className="space-y-5">
        <ParentPageHeader title={t("Documents")} />
        <ParentSection title="Document access unavailable">
          <ParentEmptyState
            title="Document access is not enabled for this child"
            description="Contact the school office to verify guardian document permissions."
          />
        </ParentSection>
      </div>
    );
  }

  const tabs: Array<{ key: DocCategory; label: string }> = [
    { key: "ALL", label: "All" },
    { key: "IDENTITY", label: "ID Card" },
    { key: "CERTIFICATES", label: "Certificates" },
    { key: "ACADEMICS", label: "Report & Admit Cards" },
    { key: "FINANCE", label: "Receipts" },
    { key: "SCHOOL", label: "School Documents" },
  ];

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("Documents")}
        subtitle={`Official issued ID card, certificates, academic records, and receipts for ${activeChild.name}.`}
        action={
          <Link
            href="/portal/account/requests"
            className="border-border bg-card text-foreground hover:bg-muted inline-flex min-h-9 items-center rounded-md border px-3 text-xs font-medium"
          >
            Request certificate / ID
          </Link>
        }
      />

      {/* Digital Student ID Card (wallet-style, official issued data only) */}
      {category === "ALL" || category === "IDENTITY" ? (
        <ParentSection
          title={t("Digital Student ID")}
          meta="Official school-issued identity card"
          action={
            data?.idCard?.pdfUrl ? (
              <a
                href={data.idCard.pdfUrl}
                className="bg-primary text-primary-foreground inline-flex min-h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium hover:opacity-90"
              >
                <Download className="size-3.5" aria-hidden="true" />
                Official PDF
              </a>
            ) : undefined
          }
        >
          {loading ? (
            <ParentSkeleton rows={3} />
          ) : error ? (
            <ParentErrorState message="Could not load student ID card." onRetry={retry} />
          ) : !data?.idCard ? (
            <ParentEmptyState
              title="No active ID card issued"
              description="Once the school office issues an official ID card for this academic session, it will appear here."
              action={
                <Link
                  href="/portal/account/requests"
                  className="text-primary text-xs font-medium hover:underline"
                >
                  Request ID card issuance
                </Link>
              }
            />
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="border-border w-full max-w-md rounded-xl border bg-[var(--parent-surface-subtle)] p-4 sm:p-5">
                <div className="border-border flex items-start justify-between gap-3 border-b pb-3">
                  <div className="min-w-0">
                    <p className="text-primary truncate text-xs font-semibold">
                      {data.idCard.schoolName}
                    </p>
                    <p className="text-muted-foreground text-[11px]">Official Student ID</p>
                  </div>
                  <ParentStatusIndicator label={data.idCard.status} tone="success" />
                </div>
                <div className="mt-3 space-y-2">
                  <p className="text-foreground truncate text-base font-semibold">
                    {data.idCard.studentName}
                  </p>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Admission No.</dt>
                      <dd className="text-foreground font-medium tabular-nums">
                        {data.idCard.admissionNumber}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Class</dt>
                      <dd className="text-foreground font-medium">
                        {[data.idCard.className, data.idCard.sectionName]
                          .filter(Boolean)
                          .join("–") || "—"}
                        {data.idCard.rollNumber ? ` · Roll ${data.idCard.rollNumber}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Card No.</dt>
                      <dd className="text-foreground font-medium tabular-nums">
                        {data.idCard.cardNumber}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Valid until</dt>
                      <dd className="text-foreground font-medium tabular-nums">
                        {data.idCard.expiresAt
                          ? formatParentDate(data.idCard.expiresAt, locale)
                          : "—"}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
              <div className="text-muted-foreground flex flex-col items-start gap-2 text-xs sm:max-w-xs">
                <p className="text-foreground flex items-center gap-1.5 font-medium">
                  <CreditCard className="text-primary size-4" aria-hidden="true" />
                  Issued {formatParentDate(data.idCard.issuedAt, locale)}
                </p>
                <p>
                  {data.idCard.pdfUrl
                    ? t("The official PDF includes the school verification code.")
                    : t("The school has not issued a downloadable PDF yet.")}
                </p>
                <Link
                  href="/portal/account/requests"
                  className="text-primary font-medium hover:underline"
                >
                  Request correction or replacement
                </Link>
              </div>
            </div>
          )}
        </ParentSection>
      ) : null}

      {/* Filter bar */}
      <div className="flex min-w-0 flex-col gap-3">
        <div className="parent-academic-tabs min-w-0" role="group" aria-label="Document categories">
          {tabs
            .filter((tab) =>
              tab.key === "ACADEMICS"
                ? activeChild.permissions.academics
                : tab.key === "FINANCE"
                  ? activeChild.permissions.fees
                  : true,
            )
            .map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategory(tab.key)}
                aria-pressed={category === tab.key}
                className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium ${
                  category === tab.key
                    ? "border-primary/40 bg-accent text-accent-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
        </div>

        <div hidden={category === "IDENTITY"} className="relative w-full">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents…"
            aria-label="Search documents"
            className="border-border bg-card text-foreground placeholder:text-muted-foreground min-h-9 w-full rounded-md border pr-3 pl-9 text-sm"
          />
        </div>
      </div>

      {category !== "IDENTITY" ? (
        <ParentSection
          title="Issued Documents"
          meta={`${flatRows.filter((r) => r.url).length} available`}
        >
          {loading ? (
            <ParentSkeleton rows={5} />
          ) : error ? (
            <ParentErrorState message="Could not load issued documents." onRetry={retry} />
          ) : flatRows.length === 0 ? (
            <ParentEmptyState
              title="No documents found"
              description="Issued certificates, report cards, admit cards, and receipts appear here once published."
            />
          ) : (
            <ul className="divide-border divide-y">
              {flatRows.map((row) => {
                const Icon =
                  row.icon === "cert"
                    ? Award
                    : row.icon === "report"
                      ? FileText
                      : row.icon === "admit"
                        ? FileSpreadsheet
                        : row.icon === "receipt"
                          ? ReceiptText
                          : FolderOpen;
                return (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="bg-accent text-accent-foreground inline-flex size-8 shrink-0 items-center justify-center rounded-md">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-foreground truncate text-sm font-medium">{row.title}</p>
                        <p className="text-muted-foreground truncate text-xs">{row.meta}</p>
                      </div>
                    </div>
                    {row.url ? (
                      <a
                        href={row.url}
                        className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-medium"
                      >
                        <Download className="text-primary size-3.5" aria-hidden="true" />
                        {row.icon === "doc" ? t("Download file") : t("Download PDF")}
                      </a>
                    ) : (
                      <span className="text-muted-foreground text-xs">File pending</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </ParentSection>
      ) : null}
    </div>
  );
}
