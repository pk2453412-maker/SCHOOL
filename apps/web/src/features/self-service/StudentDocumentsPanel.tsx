"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { portalApi } from "@arclivo/api-client";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

type StudentDocument = {
  id: string;
  title: string;
  category: string;
  status: string;
  createdAt: string;
  downloadHref: string;
  fileName?: string;
};

export function StudentDocumentsPanel() {
  const [documents, setDocuments] = useState<StudentDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    setLoading(true);
    const [result, reportCardResult] = await Promise.all([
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
    ]);
    const documents = result.documents.map((document) => ({
      ...document,
      downloadHref: `/api/v1/school/self-service/student/documents/${encodeURIComponent(document.fileAssetId)}`,
    }));
    const reportCards = reportCardResult.reportCards
      .filter((reportCard) => reportCard.resultVersion.isPublished)
      .map((reportCard) => ({
        id: reportCard.id,
        title: `Report card · ${reportCard.examination.name}`,
        category: "REPORT_CARD",
        status: "PUBLISHED",
        createdAt: reportCard.issuedAt.slice(0, 10),
        downloadHref: `/api/v1/school/self-service/student/report-cards/${encodeURIComponent(reportCard.id)}/pdf`,
      }));
    setDocuments(
      [...reportCards, ...documents].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Documents could not be loaded.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>My documents</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading your documents…
          </p>
        ) : null}
        {!loading && !error && documents.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No private documents or published report cards are available for this account.
          </p>
        ) : null}
        {documents.map((document) => (
          <div
            key={`${document.category}-${document.id}`}
            className="border-border flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
          >
            <div className="min-w-0 space-y-1">
              <p className="truncate text-sm font-medium">{document.title}</p>
              <p className="text-muted-foreground text-xs">
                {document.category.replaceAll("_", " ")} · {document.createdAt}
              </p>
              {document.fileName ? (
                <p className="text-muted-foreground truncate text-xs">{document.fileName}</p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  document.status === "ISSUED" ||
                  document.status === "VERIFIED" ||
                  document.status === "ACTIVE"
                    ? "secondary"
                    : "outline"
                }
              >
                {document.status.replaceAll("_", " ")}
              </Badge>
              <Link
                href={document.downloadHref}
                target="_blank"
                rel="noreferrer"
                className="focus-visible:ring-ring text-primary rounded-sm text-sm font-medium underline focus-visible:ring-2 focus-visible:outline-none"
              >
                Open
              </Link>
            </div>
          </div>
        ))}
        {error ? (
          <div className="space-y-2" role="alert">
            <p className="text-destructive text-sm">{error}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
