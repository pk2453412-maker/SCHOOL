"use client";

import { useEffect, useState } from "react";
import { StudentLearningPanel } from "./StudentLearningPanel";

type ChildOption = {
  id: string;
  name: string;
  admissionNumber: string;
};

export function ParentLearningPanel({ students: children }: { students: ChildOption[] }) {
  const [selectedStudentId, setSelectedStudentId] = useState(children[0]?.id ?? "");

  useEffect(() => {
    void Promise.resolve().then(() =>
      setSelectedStudentId((current) =>
        children.some((child) => child.id === current) ? current : (children[0]?.id ?? ""),
      ),
    );
  }, [children]);

  if (children.length === 0) {
    return (
      <p className="text-muted-foreground rounded-md border p-4 text-sm">
        No children with verified academic access are available.
      </p>
    );
  }

  return (
    <section className="space-y-3" aria-label="Child learning materials">
      <label className="grid max-w-md gap-1 text-sm font-medium">
        Learning child
        <select
          value={selectedStudentId}
          onChange={(event) => setSelectedStudentId(event.target.value)}
          className="border-input bg-background focus-visible:ring-ring min-h-10 rounded-md border px-3 focus-visible:ring-2 focus-visible:outline-none"
        >
          {children.map((child) => (
            <option key={child.id} value={child.id}>
              {child.name} · {child.admissionNumber}
            </option>
          ))}
        </select>
      </label>
      {selectedStudentId ? (
        <StudentLearningPanel key={selectedStudentId} studentId={selectedStudentId} />
      ) : null}
    </section>
  );
}
