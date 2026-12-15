"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { portalApi } from "@arclivo/api-client";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

type EmployeeDocument = {
  id: string;
  title: string;
  category: string;
  status: string;
  createdAt: string;
  fileAssetId: string;
  fileName: string;
};

export function EmployeeDocumentsPanel() {
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    const result = await portalApi.get<{ documents: EmployeeDocument[] }>(
      "/api/v1/school/self-service/employee/documents",
      { signal },
    );
    setDocuments(result.documents);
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
        <CardTitle>My employment documents</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading your documents…
          </p>
        ) : null}
        {!loading && !error && documents.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No employment documents are available for this account.
          </p>
        ) : null}
        {documents.map((document) => (
          <div
            key={document.id}
            className="border-border flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
          >
            <div className="min-w-0 space-y-1">
              <p className="truncate text-sm font-medium">{document.title}</p>
              <p className="text-muted-foreground text-xs">
                {document.category.replaceAll("_", " ")} · {document.createdAt}
              </p>
              <p className="text-muted-foreground truncate text-xs">{document.fileName}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={document.status === "VERIFIED" ? "secondary" : "outline"}>
                {document.status.replaceAll("_", " ")}
              </Badge>
              <Link
                href={`/api/v1/school/self-service/employee/documents/${encodeURIComponent(document.id)}`}
                className="focus-visible:ring-ring text-primary rounded-sm text-sm font-medium underline focus-visible:ring-2 focus-visible:outline-none"
              >
                Download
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
