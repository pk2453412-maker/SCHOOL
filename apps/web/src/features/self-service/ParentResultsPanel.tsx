"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type GuardianResult = {
  id: string;
  student: { id: string; preferredDisplayName: string; admissionNumber: string };
  examination: { name: string };
  percentage: unknown;
  overallGrade: string | null;
};

type GuardianChildOption = { id: string; name: string; admissionNumber: string };

export function ParentResultsPanel({ students: children }: { students: GuardianChildOption[] }) {
  const [results, setResults] = useState<GuardianResult[]>([]);
  const [choice, setSelectedStudentId] = useState("");
  const selectedStudentId = children.length === 1 ? children[0]!.id : choice;
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setResults([]);
      setError(null);
    });
    const query = new URLSearchParams();
    if (selectedStudentId) query.set("studentId", selectedStudentId);
    const queryString = query.toString();
    void portalApi
      .get<{ results: GuardianResult[] }>(
        `/api/v1/school/self-service/parent/results${queryString ? `?${queryString}` : ""}`,
        { signal: controller.signal },
      )
      .then((payload) => {
        if (!controller.signal.aborted) setResults(Array.isArray(payload.results) ? payload.results : []);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error ? cause.message : "Published results could not be loaded.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selectedStudentId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Children’s published results</CardTitle>
      </CardHeader>
      <CardContent>
        {children.length > 1 ? (
          <label className="mb-4 grid max-w-sm gap-1 text-sm">
            Child
            <select
              aria-label="Results child"
              value={selectedStudentId}
              onChange={(event) => setSelectedStudentId(event.target.value)}
              className="border-input bg-background min-h-10 rounded-md border px-3"
            >
              <option value="">All children with academic access</option>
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
            No published results are available for your verified academic relationships.
          </p>
        ) : null}
        <ul className="divide-border divide-y">
          {results.map((result) => (
            <li
              key={result.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
            >
              <div>
                <p className="font-medium">{result.student.preferredDisplayName}</p>
                <p className="text-muted-foreground text-xs">
                  {result.examination.name} · {result.student.admissionNumber}
                </p>
              </div>
              <p className="text-right">
                {String(result.percentage)}%
                {result.overallGrade ? ` · Grade ${result.overallGrade}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
