"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";

type AssetAssignment = {
  id: string;
  asset: { assetCode: string; name: string; serialNumber: string | null; condition: string };
  assignedAt: string;
  returnedAt: string | null;
  status: string;
  location: string | null;
};

export function EmployeeAssetsPanel() {
  const [assignments, setAssignments] = useState<AssetAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void portalApi
      .get<{ assignments: AssetAssignment[] }>("/api/v1/school/self-service/employee/assets", {
        signal: controller.signal,
      })
      .then((payload) =>
        setAssignments(Array.isArray(payload.assignments) ? payload.assignments : []),
      )
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Assigned assets could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>My assigned assets</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading your assets…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {!loading && !error && assignments.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No assets are assigned to your employee record.
          </p>
        ) : null}
        <ul className="divide-border divide-y">
          {assignments.map((assignment) => (
            <li key={assignment.id} className="space-y-1 py-3 text-sm">
              <p className="font-medium">
                {assignment.asset.name} · {assignment.asset.assetCode}
              </p>
              <p className="text-muted-foreground text-xs">
                {assignment.status.replaceAll("_", " ")} · {assignment.asset.condition}
                {assignment.location ? " · " + assignment.location : ""}
              </p>
              {assignment.asset.serialNumber ? (
                <p className="text-muted-foreground text-xs">
                  Serial: {assignment.asset.serialNumber}
                </p>
              ) : null}
              <p className="text-muted-foreground text-xs">
                Assigned{" "}
                <time dateTime={assignment.assignedAt}>
                  {new Date(assignment.assignedAt).toLocaleDateString()}
                </time>
                {assignment.returnedAt ? (
                  <>
                    {" "}
                    · Returned{" "}
                    <time dateTime={assignment.returnedAt}>
                      {new Date(assignment.returnedAt).toLocaleDateString()}
                    </time>
                  </>
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
