"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpDown, Download, Eye, Search, UserPlus } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  Checkbox,
  EmptyState,
  Input,
  NativeSelect,
} from "@arclivo/ui";
import type { StudentSummaryRecord } from "@arclivo/students";
import { StudentAvatar } from "./StudentAvatar";
import { StudentStatus } from "./StudentStatus";

export interface StudentTableProps {
  items: StudentSummaryRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  branches: Array<{ id: string; name: string; code: string }>;
  sessions: Array<{ id: string; name: string }>;
  canCreate?: boolean;
  canExport?: boolean;
  showGuardianColumn?: boolean;
  onQueryChange?: (next: {
    search?: string;
    branchId?: string;
    academicSessionId?: string;
    status?: string;
    className?: string;
    sortBy?: string;
    sortOrder?: string;
    page?: number;
  }) => void;
  onExport?: (format: "CSV" | "XLSX", selectedIds: string[]) => void;
}

export function StudentTable({
  items,
  totalCount,
  page,
  pageSize,
  branches,
  sessions,
  canCreate = false,
  canExport = false,
  showGuardianColumn = false,
  onQueryChange,
  onExport,
}: StudentTableProps) {
  const [search, setSearch] = useState("");
  const [branchId, setBranchId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [status, setStatus] = useState("");
  const [className, setClassName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showAdmDate, setShowAdmDate] = useState(true);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? items.map((s) => s.id) : []);
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-3 p-4">
          <div data-directory-controls="" className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
                <Input
                  value={search}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setSearch(nextVal);
                    onQueryChange?.({ search: nextVal, branchId, academicSessionId: sessionId, status, className, page: 0 });
                  }}
                  placeholder="Search student name or admission #..."
                  className="pl-8"
                  aria-label="Search students"
                />
              </div>
              <NativeSelect
                aria-label="Filter by branch"
                value={branchId}
                onChange={(e) => {
                  const v = e.target.value;
                  setBranchId(v);
                  onQueryChange?.({ search, branchId: v, academicSessionId: sessionId, status, className, page: 0 });
                }}
              >
                <option value="">All authorized branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label="Filter by academic session"
                value={sessionId}
                onChange={(e) => {
                  const v = e.target.value;
                  setSessionId(v);
                  onQueryChange?.({ search, branchId, academicSessionId: v, status, className, page: 0 });
                }}
              >
                <option value="">Active / all sessions</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label="Filter by lifecycle status"
                value={status}
                onChange={(e) => {
                  const v = e.target.value;
                  setStatus(v);
                  onQueryChange?.({ search, branchId, academicSessionId: sessionId, status: v, className, page: 0 });
                }}
              >
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PENDING_ADMISSION">Pending admission</option>
                <option value="ON_LEAVE">On leave</option>
                <option value="INACTIVE">Inactive</option>
                <option value="TRANSFERRED">Transferred</option>
                <option value="WITHDRAWN">Withdrawn</option>
                <option value="GRADUATED">Graduated</option>
              </NativeSelect>
              <Input
                value={className}
                onChange={(e) => {
                  const v = e.target.value;
                  setClassName(v);
                  onQueryChange?.({ search, branchId, academicSessionId: sessionId, status, className: v, page: 0 });
                }}
                placeholder="Class filter (e.g. Grade 5)"
                className="w-40"
                aria-label="Filter by class"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShowAdmDate((v) => !v)}
              >
                <Eye className="mr-1.5 size-3.5" aria-hidden="true" />
                {showAdmDate ? "Hide Adm Date" : "Show Adm Date"}
              </Button>
              {canExport ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onExport?.("CSV", selectedIds)}
                  >
                    <Download className="mr-1.5 size-3.5" aria-hidden="true" /> Export CSV
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onExport?.("XLSX", selectedIds)}
                  >
                    Excel (.xlsx)
                  </Button>
                </>
              ) : null}
              {canCreate ? (
                <Link href="/portal/students/new">
                  <Button size="sm" className="gap-1.5">
                    <UserPlus className="size-3.5" aria-hidden="true" /> New Admission
                  </Button>
                </Link>
              ) : null}
            </div>
          </div>

          {items.length === 0 ? (
            <EmptyState
              title="No students match your criteria"
              description="Adjust filters above, import a spreadsheet, or admit a new student."
            />
          ) : (
            <div className="overflow-x-auto">
              <table data-student-list="" className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="w-8 py-2.5 pr-2">
                      <Checkbox
                        aria-label="Select visible students"
                        checked={items.length > 0 && selectedIds.length === items.length}
                        onCheckedChange={(checked) => toggleAll(Boolean(checked))}
                      />
                    </th>
                    <th className="py-2.5 pr-3 font-medium">Student</th>
                    <th className="py-2.5 pr-3 font-medium">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 hover:text-foreground"
                        onClick={() => {
                          const nextOrder = sortOrder === "asc" ? "desc" : "asc";
                          setSortOrder(nextOrder);
                          onQueryChange?.({ search, branchId, academicSessionId: sessionId, status, className, sortBy: "admissionNumber", sortOrder: nextOrder });
                        }}
                      >
                        Admission # <ArrowUpDown className="size-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-2.5 pr-3 font-medium">Class / Section</th>
                    <th className="py-2.5 pr-3 font-medium">Roll #</th>
                    <th className="py-2.5 pr-3 font-medium">Branch</th>
                    {showGuardianColumn ? <th className="py-2.5 pr-3 font-medium">Primary Guardian</th> : null}
                    {showAdmDate ? <th className="py-2.5 pr-3 font-medium">Admitted</th> : null}
                    <th className="py-2.5 pr-3 font-medium">Status</th>
                    <th className="py-2.5 text-right font-medium">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((st) => (
                    <tr key={st.id} className="hover:bg-muted/30">
                      <td className="py-2.5 pr-2">
                        <Checkbox
                          aria-label={`Select ${st.displayName}`}
                          checked={selectedIds.includes(st.id)}
                          onCheckedChange={() => toggleRow(st.id)}
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <StudentAvatar studentId={st.id} displayName={st.displayName} photoAssetId={st.photoAssetId} size="sm" />
                          <div>
                            <Link href={`/portal/students/${st.id}`} className="font-medium text-foreground hover:text-primary">
                              {st.displayName}
                            </Link>
                            {st.missingRequiredDocsCount > 0 ? (
                              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                                {st.missingRequiredDocsCount} pending doc(s)
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td data-label="Admission #" className="py-2.5 pr-3 font-mono text-[11px] text-foreground">{st.admissionNumber}</td>
                      <td data-label="Class / Section" className="py-2.5 pr-3">
                        {st.currentClassName ?? "Unplaced"}
                        {st.currentSectionName ? ` · ${st.currentSectionName}` : ""}
                      </td>
                      <td data-label="Roll #" className="py-2.5 pr-3 tabular-nums text-muted-foreground">{st.currentRollNumber ?? "—"}</td>
                      <td data-label="Branch" className="py-2.5 pr-3">{st.branchName ?? "Unassigned"}</td>
                      {showGuardianColumn ? (
                        <td data-label="Primary Guardian" className="py-2.5 pr-3 text-muted-foreground">{st.primaryGuardianName ?? "—"}</td>
                      ) : null}
                      {showAdmDate ? (
                        <td data-label="Admitted" className="py-2.5 pr-3 tabular-nums text-muted-foreground">{st.admissionDate}</td>
                      ) : null}
                      <td className="py-2.5 pr-3">
                        <StudentStatus status={st.lifecycleStatus} />
                      </td>
                      <td className="py-2.5 text-right">
                        <Link href={`/portal/students/${st.id}`}>
                          <Button size="sm" variant="ghost">Open</Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
            <span>
              Showing {items.length} of {totalCount} student record(s)
              {selectedIds.length > 0 ? ` · ${selectedIds.length} selected` : ""}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page <= 0}
                onClick={() => onQueryChange?.({ search, branchId, academicSessionId: sessionId, status, className, page: page - 1 })}
              >
                Previous
              </Button>
              <span className="tabular-nums">Page {page + 1} / {totalPages}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page + 1 >= totalPages}
                onClick={() => onQueryChange?.({ search, branchId, academicSessionId: sessionId, status, className, page: page + 1 })}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
