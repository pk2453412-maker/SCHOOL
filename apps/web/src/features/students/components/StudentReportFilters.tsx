"use client";

import { Download } from "lucide-react";
import { Button, Card, CardContent, Input, NativeSelect } from "@arclivo/ui";

export function StudentReportFilters({
  reportKey,
  branchId,
  fromDate,
  toDate,
  branches,
  onChange,
  onDownload,
}: {
  reportKey: string;
  branchId: string;
  fromDate: string;
  toDate: string;
  branches: Array<{ id: string; name: string }>;
  onChange: (next: { reportKey?: string; branchId?: string; fromDate?: string; toDate?: string }) => void;
  onDownload?: (format: "CSV" | "XLSX" | "PDF") => void;
}) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect aria-label="Report type" value={reportKey} onChange={(e) => onChange({ reportKey: e.target.value })}>
            <option value="admission_register">Admission register</option>
            <option value="student_strength">Student strength summary</option>
            <option value="class_wise">Class-wise student report</option>
            <option value="branch_wise">Branch-wise student report</option>
            <option value="new_admissions">New admissions report</option>
            <option value="withdrawn_students">Withdrawn students report</option>
            <option value="student_transfers">Student transfers report</option>
            <option value="enrollment_history">Enrollment history report</option>
            <option value="document_verification">Document verification report</option>
            <option value="guardian_accounts">Guardian account report</option>
          </NativeSelect>
          <NativeSelect aria-label="Branch scope" value={branchId} onChange={(e) => onChange({ branchId: e.target.value })}>
            <option value="">All authorized branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </NativeSelect>
          <Input type="date" aria-label="From date" value={fromDate} onChange={(e) => onChange({ fromDate: e.target.value })} className="w-36" />
          <Input type="date" aria-label="To date" value={toDate} onChange={(e) => onChange({ toDate: e.target.value })} className="w-36" />
        </div>
        {onDownload ? (
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => onDownload("CSV")}>
              <Download className="mr-1.5 size-3.5" aria-hidden="true" /> CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => onDownload("XLSX")}>Excel</Button>
            <Button size="sm" variant="outline" onClick={() => onDownload("PDF")}>PDF</Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
