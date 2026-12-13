"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type Result = {
  id: string;
  examination: { name: string };
  academicClass?: { name: string } | null;
  obtainedMarksTotal?: unknown;
  maxMarksTotal?: unknown;
  percentage?: unknown;
  overallGrade?: string | null;
  subjectResults: Array<{
    id: string;
    subject: { name: string };
    obtainedMarks?: unknown;
    maxMarks?: unknown;
    grade?: string | null;
  }>;
};

export function StudentResultsPanel() {
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    void portalApi
      .get<{ results: Result[] }>("/api/v1/school/self-service/student/results", {
        signal: controller.signal,
      })
      .then((payload) => setResults(Array.isArray(payload.results) ? payload.results : []))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Results could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Published results</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading published results…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {!loading && !error && results.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            There are no published results for your account yet.
          </p>
        ) : null}
        <ul className="divide-border divide-y">
          {results.map((result) => (
            <li key={result.id} className="space-y-2 py-3">
              <div>
                <p className="text-sm font-medium">{result.examination.name}</p>
                <p className="text-muted-foreground text-xs">
                  {result.academicClass?.name ?? "Examination result"}
                </p>
              </div>
              {result.subjectResults.length ? (
                <ul className="space-y-1 pl-3">
                  {result.subjectResults.map((subject) => (
                    <li key={subject.id} className="flex justify-between gap-3 text-xs">
                      <span>{subject.subject.name}</span>
                      <span>
                        {subject.obtainedMarks == null ? "—" : String(subject.obtainedMarks)}
                        {subject.maxMarks == null ? "" : ` / ${String(subject.maxMarks)}`}
                        {subject.grade ? ` · ${subject.grade}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="text-xs font-medium">
                {result.obtainedMarksTotal == null
                  ? "Published"
                  : `${String(result.obtainedMarksTotal)} / ${String(result.maxMarksTotal)}`}
                {result.percentage == null ? "" : ` · ${String(result.percentage)}%`}
                {result.overallGrade ? ` · Grade ${result.overallGrade}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
