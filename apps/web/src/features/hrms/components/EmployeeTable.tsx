"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NativeSelect } from "@arclivo/ui";
import { Download, Search, UserPlus } from "lucide-react";
import { EmployeeAvatar, EmployeeStatus } from "./EmployeeStatus";

export interface EmployeeDirectoryItem {
  id: string;
  employee_code: string;
  display_name: string;
  category_key: string;
  is_teacher: boolean;
  employment_type: string;
  joining_date: string;
  status: string;
  branch_id: string | null;
  branch_name: string | null;
  department_name: string | null;
  designation_name: string | null;
  erp_account_status: string;
}

export function EmployeeTable({
  items,
  total,
  page,
  pageSize,
  branches,
  departments,
  designations,
  permissions,
  onFilterChange,
  onPageChange,
}: {
  items: EmployeeDirectoryItem[];
  total: number;
  page: number;
  pageSize: number;
  branches: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; name: string }>;
  designations: Array<{ id: string; name: string }>;
  permissions: string[];
  onFilterChange: (filters: Record<string, string>) => void;
  onPageChange: (nextPage: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [branchId, setBranchId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [designationId, setDesignationId] = useState("");
  const [status, setStatus] = useState("");
  const [showJoiningDate, setShowJoiningDate] = useState(true);

  const canCreate = permissions.includes("employees.create");
  const canExport = permissions.includes("employees.export");
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const applyFilters = (overrides?: Record<string, string>) => {
    const next = { search, branchId, departmentId, designationId, status, ...overrides };
    onFilterChange(next);
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">Employee directory ({total})</CardTitle>
          <p className="text-xs text-muted-foreground">
            Master employee records scoped to your authorized branches. Salary and bank details are hidden by default.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowJoiningDate((v) => !v)}>
            {showJoiningDate ? "Hide joining col" : "Show joining col"}
          </Button>
          {canExport ? (
            <>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/api/v1/school/employees/export?format=CSV"
                download
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-muted"
              >
                <Download className="size-3.5" aria-hidden="true" />
                Export CSV
              </a>
            </>
          ) : null}
          {canCreate ? (
            <Link
              href="/portal/employees/new"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <UserPlus className="size-3.5" aria-hidden="true" />
              Register employee
            </Link>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
            <Input
              aria-label="Search employees"
              placeholder="Search name, code, or email..."
              className="pl-8"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                applyFilters({ search: e.target.value });
              }}
            />
          </div>
          <NativeSelect
            aria-label="Filter by branch"
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              applyFilters({ branchId: e.target.value });
            }}
          >
            <option value="">All authorized branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Filter by department"
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              applyFilters({ departmentId: e.target.value });
            }}
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              applyFilters({ status: e.target.value });
            }}
          >
            <option value="">All lifecycle statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ONBOARDING">Onboarding</option>
            <option value="ON_LEAVE">On leave</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="RESIGNED">Resigned</option>
            <option value="RETIRED">Retired</option>
          </NativeSelect>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Designation:</span>
          <NativeSelect
            aria-label="Filter by designation"
            value={designationId}
            onChange={(e) => {
              setDesignationId(e.target.value);
              applyFilters({ designationId: e.target.value });
            }}
          >
            <option value="">All designations</option>
            {designations.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </NativeSelect>
        </div>

        {items.length === 0 ? (
          <EmptyState title="No employees found" description="Try clearing directory filters or register a new employee." />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/60 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Employee</th>
                  <th className="px-3 py-2.5 font-medium">Code</th>
                  <th className="px-3 py-2.5 font-medium">Department</th>
                  <th className="px-3 py-2.5 font-medium">Designation</th>
                  <th className="px-3 py-2.5 font-medium">Branch</th>
                  {showJoiningDate ? <th className="px-3 py-2.5 font-medium">Joined</th> : null}
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">ERP Account</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((emp) => (
                  <tr key={emp.id} className="hover:bg-muted/30">
                    <td className="px-3 py-2.5">
                      <Link href={`/portal/employees/${emp.id}`} className="flex items-center gap-2.5 font-medium text-foreground hover:text-indigo-600">
                        <EmployeeAvatar displayName={emp.display_name} />
                        <div>
                          <div>{emp.display_name}</div>
                          <div className="text-[11px] text-muted-foreground">{emp.category_key}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">{emp.employee_code}</td>
                    <td className="px-3 py-2.5">{emp.department_name ?? "—"}</td>
                    <td className="px-3 py-2.5">{emp.designation_name ?? "—"}</td>
                    <td className="px-3 py-2.5">{emp.branch_name ?? "School-wide"}</td>
                    {showJoiningDate ? <td className="px-3 py-2.5">{emp.joining_date}</td> : null}
                    <td className="px-3 py-2.5"><EmployeeStatus status={emp.status} /></td>
                    <td className="px-3 py-2.5">
                      <Badge variant="outline" className="text-[10px]">{emp.erp_account_status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Page {page + 1} of {totalPages}</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => onPageChange(page - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => onPageChange(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
