"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { EmployeeTable, type EmployeeDirectoryItem } from "../components/EmployeeTable";
import { EmployeeRegistrationWizard } from "../components/EmployeeRegistrationWizard";
import { EmployeeProfile, type EmployeeProfilePayload } from "../components/EmployeeProfile";
import { HRDashboard } from "../components/CardsCertificatesImportReports";

export function EmployeeDirectoryClient({
  initialItems,
  initialTotal,
  branches,
  departments,
  designations,
  permissions,
}: {
  initialItems: EmployeeDirectoryItem[];
  initialTotal: number;
  branches: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; name: string }>;
  designations: Array<{ id: string; name: string }>;
  permissions: string[];
}) {
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<Record<string, string>>({});

  const fetchDirectory = async (nextFilters: Record<string, string>, nextPage: number) => {
    const sp = new URLSearchParams({ page: String(nextPage), pageSize: "25" });
    Object.entries(nextFilters).forEach(([k, v]) => {
      if (v) sp.set(k, v);
    });
    const res = await fetch(`/api/v1/school/employees?${sp.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.data?.items ?? []);
      setTotal(json.data?.total ?? 0);
    }
  };

  return (
    <EmployeeTable
      items={items}
      total={total}
      page={page}
      pageSize={25}
      branches={branches}
      departments={departments}
      designations={designations}
      permissions={permissions}
      onFilterChange={(next) => {
        setFilters(next);
        setPage(0);
        void fetchDirectory(next, 0);
      }}
      onPageChange={(nextPage) => {
        setPage(nextPage);
        void fetchDirectory(filters, nextPage);
      }}
    />
  );
}

export function EmployeeWizardClient({
  branches,
  departments,
  designations,
  categories,
  canManageCompensation,
  canManageAccounts,
}: {
  branches: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; name: string }>;
  designations: Array<{ id: string; name: string }>;
  categories: Array<{ key: string; name: string }>;
  canManageCompensation: boolean;
  canManageAccounts: boolean;
}) {
  const router = useRouter();
  return (
    <EmployeeRegistrationWizard
      branches={branches}
      departments={departments}
      designations={designations}
      categories={categories}
      canManageCompensation={canManageCompensation}
      canManageAccounts={canManageAccounts}
      onCreated={(created) => router.push(`/portal/employees/${created.id}`)}
    />
  );
}

export function EmployeeProfileClient({ data }: { data: EmployeeProfilePayload }) {
  return <EmployeeProfile data={data} />;
}

export function DevHrmsPlayground() {
  const [selectedSchool, setSelectedSchool] = useState<"SPS" | "GVA" | "NDS">("SPS");

  const demoWorkspaces = {
    SPS: {
      schoolName: "Sunrise Public School",
      reports: {
        capacity: { activeStaffCount: 42, staffLimit: 60, activeTeacherCount: 28, teacherLimit: 35 },
        byDepartment: [
          { label: "Mathematics", count: 8 },
          { label: "Science", count: 10 },
          { label: "Administration", count: 6 },
        ],
        byCategory: [
          { label: "TEACHING", count: 28 },
          { label: "ADMIN", count: 8 },
          { label: "SUPPORT", count: 6 },
        ],
        byBranch: [{ label: "Main Campus", count: 30 }, { label: "North Wing", count: 12 }],
        expiringContracts: [],
        pendingDocumentVerifications: 3,
        pendingOnboardings: 2,
      },
      recruitment: { requisitionsCount: 4, totalCandidates: 11, scheduledInterviews: 3, offersIssuedOrAccepted: 2 },
    },
    GVA: {
      schoolName: "Green Valley Academy",
      reports: {
        capacity: { activeStaffCount: 24, staffLimit: 40, activeTeacherCount: 16, teacherLimit: 25 },
        byDepartment: [{ label: "Academic Department", count: 16 }, { label: "HR", count: 2 }],
        byCategory: [{ label: "TEACHING", count: 16 }, { label: "ADMIN", count: 8 }],
        byBranch: [{ label: "Green Valley Main", count: 24 }],
        expiringContracts: [],
        pendingDocumentVerifications: 1,
        pendingOnboardings: 1,
      },
      recruitment: { requisitionsCount: 2, totalCandidates: 5, scheduledInterviews: 1, offersIssuedOrAccepted: 1 },
    },
    NDS: {
      schoolName: "National Demo School",
      reports: {
        capacity: { activeStaffCount: 14, staffLimit: 25, activeTeacherCount: 9, teacherLimit: 15 },
        byDepartment: [{ label: "School Management", count: 4 }, { label: "English", count: 5 }],
        byCategory: [{ label: "TEACHING", count: 9 }, { label: "MANAGEMENT", count: 5 }],
        byBranch: [{ label: "Central Campus", count: 14 }],
        expiringContracts: [],
        pendingDocumentVerifications: 0,
        pendingOnboardings: 0,
      },
      recruitment: { requisitionsCount: 1, totalCandidates: 2, scheduledInterviews: 0, offersIssuedOrAccepted: 0 },
    },
  } as const;

  const active = demoWorkspaces[selectedSchool];

  return (
    <div className="space-y-4">
      <InlineAlert message="Development Playground ONLY — isolated sample state across 3 schools. Never exposed in production." />
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Tenant Switcher (Demo Only)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 text-xs">
          {(["SPS", "GVA", "NDS"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setSelectedSchool(code)}
              className={`rounded-md px-3 py-1.5 font-medium ${
                selectedSchool === code ? "bg-indigo-600 text-white" : "border border-border bg-card"
              }`}
            >
              {demoWorkspaces[code].schoolName}
            </button>
          ))}
        </CardContent>
      </Card>
      <HRDashboard
        schoolName={active.schoolName}
        reports={{
          ...active.reports,
          byDepartment: [...active.reports.byDepartment],
          byCategory: [...active.reports.byCategory],
          byBranch: [...active.reports.byBranch],
          expiringContracts: [...active.reports.expiringContracts],
        }}
        recruitment={active.recruitment}
      />
    </div>
  );
}
