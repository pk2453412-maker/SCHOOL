"use client";

import { useCallback, useEffect, useState } from "react";
import { portalApi } from "@arclivo/api-client";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

type ChildOption = {
  id: string;
  name: string;
  admissionNumber: string;
  canAccessDocuments: boolean;
  canAccessAcademics: boolean;
};
type ParentDocument = {
  id: string;
  title: string;
  category: string;
  createdAt: string;
  status: string;
  downloadHref: string;
};

export function ParentDocumentsPanel({ students: children }: { students: ChildOption[] }) {
  const [selectedStudentId, setSelectedStudentId] = useState(children[0]?.id ?? "");
  const [documents, setDocuments] = useState<ParentDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const selectedChild = children.find((child) => child.id === selectedStudentId);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setSelectedStudentId((current) =>
        children.some((child) => child.id === current) ? current : (children[0]?.id ?? ""),
      );
    });
  }, [children]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!selectedStudentId) {
        setDocuments([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      setDocuments([]);
      try {
        const [sharedPayload, reportCardPayload] = await Promise.all([
          selectedChild?.canAccessDocuments
            ? portalApi.post<{
                documents: Array<{
                  id: string;
                  title: string;
                  category: string;
                  createdAt: string;
                  fileAssetId: string;
                }>;
              }>(
                "/api/v1/school/self-service/parent/documents",
                { studentId: selectedStudentId },
                { signal },
              )
            : Promise.resolve({ documents: [] }),
          selectedChild?.canAccessAcademics
            ? portalApi.get<{
                reportCards: Array<{
                  id: string;
                  reportCardNumber: string;
                  issuedAt: string;
                  student: { id: string };
                  examination: { name: string };
                  resultVersion: { isPublished: boolean };
                }>;
              }>("/api/v1/school/examinations/report-cards", { signal })
            : Promise.resolve({ reportCards: [] }),
        ]);
        const sharedDocuments = sharedPayload.documents.map((document) => ({
          id: document.id,
          title: document.title,
          category: document.category,
          createdAt: document.createdAt,
          status: "VERIFIED",
          downloadHref: `/api/v1/school/self-service/parent/documents/${encodeURIComponent(document.fileAssetId)}`,
        }));
        const reportCards = reportCardPayload.reportCards
          .filter(
            (reportCard) =>
              reportCard.student.id === selectedStudentId && reportCard.resultVersion.isPublished,
          )
          .map((reportCard) => ({
            id: reportCard.id,
            title: `Report card · ${reportCard.examination.name}`,
            category: "REPORT_CARD",
            createdAt: reportCard.issuedAt.slice(0, 10),
            status: "PUBLISHED",
            downloadHref: `/api/v1/school/examinations/report-cards/${encodeURIComponent(reportCard.id)}/pdf`,
          }));
        setDocuments(
          [...reportCards, ...sharedDocuments].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          ),
        );
      } catch (cause) {
        if (!signal?.aborted) {
          setError(cause instanceof Error ? cause.message : "Documents could not be loaded.");
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [children, selectedChild, selectedStudentId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  if (children.length === 0) {
    return (
      <p className="text-muted-foreground rounded-md border p-4 text-sm">
        No verified child relationship currently grants parent document access.
      </p>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {selectedChild ? `${selectedChild.name} · Documents` : "Child documents"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {children.length > 1 ? (
          <label className="grid max-w-md gap-1 text-sm">
            Child
            <select
              aria-label="Documents child"
              value={selectedStudentId}
              onChange={(event) => setSelectedStudentId(event.target.value)}
              className="border-input bg-background min-h-10 rounded-md border px-3"
            >
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.name} — {child.admissionNumber}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading authorized documents…
          </p>
        ) : null}
        {error ? (
          <div className="space-y-2" role="alert">
            <p className="text-destructive text-sm">{error}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : null}
        {!loading && !error && documents.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No verified parent-shareable documents are available for this child.
          </p>
        ) : null}
        <ul className="divide-border divide-y">
          {documents.map((document) => (
            <li
              key={`${document.category}-${document.id}`}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="space-y-1">
                <p className="text-sm font-medium">{document.title}</p>
                <p className="text-muted-foreground text-xs">
                  {document.category.replaceAll("_", " ")} · {document.createdAt}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{document.status}</Badge>
                <a
                  href={document.downloadHref}
                  className="focus-visible:ring-ring text-primary rounded-sm text-sm font-medium underline focus-visible:ring-2 focus-visible:outline-none"
                >
                  Download
                </a>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
