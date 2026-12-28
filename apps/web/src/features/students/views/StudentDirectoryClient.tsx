"use client";

import { useState } from "react";
import Link from "next/link";
import { FileSpreadsheet, IdCard, ScrollText, TrendingUp } from "lucide-react";
import { Button, InlineAlert } from "@arclivo/ui";
import type { StudentCapacitySnapshot, StudentSummaryRecord } from "@arclivo/students";
import { StudentCapacityIndicator } from "../components/StudentCapacityIndicator";
import { StudentTable } from "../components/StudentTable";

export function StudentDirectoryClient({
  initialItems,
  initialTotalCount,
  branches,
  sessions,
  capacity,
  permissions,
}: {
  initialItems: StudentSummaryRecord[];
  initialTotalCount: number;
  branches: Array<{ id: string; code: string; name: string }>;
  sessions: Array<{ id: string; name: string }>;
  capacity: StudentCapacitySnapshot;
  permissions: string[];
}) {
  const permSet = new Set(permissions);
  const [items, setItems] = useState(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [page, setPage] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const fetchStudents = async (query: {
    search?: string;
    branchId?: string;
    academicSessionId?: string;
    status?: string;
    className?: string;
    sortBy?: string;
    sortOrder?: string;
    page?: number;
  }) => {
    const sp = new URLSearchParams();
    if (query.search) sp.set("search", query.search);
    if (query.branchId) sp.set("branchId", query.branchId);
    if (query.academicSessionId) sp.set("academicSessionId", query.academicSessionId);
    if (query.status) sp.set("status", query.status);
    if (query.className) sp.set("className", query.className);
    if (query.sortBy) sp.set("sortBy", query.sortBy);
    if (query.sortOrder) sp.set("sortOrder", query.sortOrder);
    const nextPage = query.page ?? 0;
    sp.set("page", String(nextPage));

    const res = await fetch(`/api/v1/school/students?${sp.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as { data?: { items: StudentSummaryRecord[]; totalCount: number } };
    if (json.data) {
      setItems(json.data.items);
      setTotalCount(json.data.totalCount);
      setPage(nextPage);
    }
  };

  const handleExport = async (format: "CSV" | "XLSX") => {
    setStatusMsg(null);
    const res = await fetch("/api/v1/school/students/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportType: "DIRECTORY", format }),
    });
    const json = (await res.json()) as {
      data?: { fileName: string; mimeType: string; contentBase64: string; rowCount: number };
      error?: { message: string };
    };
    if (!res.ok || !json.data) {
      setStatusMsg(json.error?.message ?? "Export failed.");
      return;
    }
    const bytes = Uint8Array.from(atob(json.data.contentBase64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: json.data.mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = json.data.fileName;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${json.data.rowCount} record(s) privately as ${json.data.fileName}.`);
  };

  return (
    <div className="space-y-4" data-student-directory="">
      <div className="flex flex-wrap gap-2">
        {permSet.has("students.import") ? (
          <Link href="/portal/students/import">
            <Button size="sm" variant="outline"><FileSpreadsheet className="mr-1.5 size-3.5" aria-hidden="true" /> Bulk Import</Button>
          </Link>
        ) : null}
        {permSet.has("students.promote") ? (
          <Link href="/portal/students/promotions">
            <Button size="sm" variant="outline"><TrendingUp className="mr-1.5 size-3.5" aria-hidden="true" /> Promotions</Button>
          </Link>
        ) : null}
        <Link href="/portal/students/id-cards">
          <Button size="sm" variant="outline"><IdCard className="mr-1.5 size-3.5" aria-hidden="true" /> ID Cards</Button>
        </Link>
        <Link href="/portal/students/certificates">
          <Button size="sm" variant="outline"><ScrollText className="mr-1.5 size-3.5" aria-hidden="true" /> Certificates</Button>
        </Link>
        <Link href="/portal/students/reports">
          <Button size="sm" variant="outline">Reports</Button>
        </Link>
      </div>

      <StudentCapacityIndicator capacity={capacity} />

      {statusMsg ? <InlineAlert variant="info" title="Student Export" message={statusMsg} /> : null}

      <StudentTable
        items={items}
        totalCount={totalCount}
        page={page}
        pageSize={25}
        branches={branches}
        sessions={sessions}
        canCreate={permSet.has("students.create")}
        canExport={permSet.has("students.export")}
        showGuardianColumn={permSet.has("guardians.view")}
        onQueryChange={fetchStudents}
        onExport={(format) => void handleExport(format)}
      />
    </div>
  );
}
