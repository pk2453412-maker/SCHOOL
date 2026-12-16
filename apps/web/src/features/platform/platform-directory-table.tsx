"use client";

import Link from "next/link";
import {
  Badge,
  DataTable,
  type DataTableProps,
} from "@arclivo/ui";
import type { OnChangeFn, PaginationState } from "@tanstack/react-table";
import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type SchoolRow = {
  id: string;
  schoolCode: string;
  slug: string;
  name: string;
  status: string;
  city: string | null;
  stateProvince: string | null;
  branchCount: number;
  primaryBranchName: string | null;
  createdAt: string;
};

type BranchRow = {
  id: string;
  code: string;
  name: string;
  schoolId: string;
  schoolName: string;
  city: string | null;
  stateProvince: string | null;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: string;
};

type WebsiteRow = {
  schoolId: string;
  schoolName: string;
  pageCount: number;
  publishedPageCount: number;
  draftPageCount: number;
  hasTheme: boolean;
  updatedAt: string;
};

type DomainRow = {
  id: string;
  hostname: string;
  schoolId: string;
  schoolName: string;
  type: string;
  verificationStatus: string;
  storedCertificateStatus: string;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: string;
};

type DirectoryProps =
  | { kind: "schools"; rows: SchoolRow[]; total: number; page: number; pageSize: number }
  | { kind: "branches"; rows: BranchRow[]; total: number; page: number; pageSize: number }
  | { kind: "websites"; rows: WebsiteRow[]; total: number; page: number; pageSize: number }
  | { kind: "domains"; rows: DomainRow[]; total: number; page: number; pageSize: number };

function useUrlPagination(page: number, pageSize: number): OnChangeFn<PaginationState> {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.toString();

  return useCallback((updater) => {
    const current = { pageIndex: page, pageSize };
    const next = typeof updater === "function" ? updater(current) : updater;
    const params = new URLSearchParams(currentQuery);
    params.set("page", String(next.pageIndex));
    params.set("pageSize", String(next.pageSize));
    router.push(`${pathname}?${params.toString()}`);
  }, [currentQuery, page, pageSize, pathname, router]);
}

function statusVariant(status: string) {
  if (status === "ACTIVE" || status === "VERIFIED") return "success" as const;
  if (status === "TRIAL" || status === "PENDING" || status === "DRAFT") return "warning" as const;
  if (status === "SUSPENDED" || status === "FAILED" || status === "INACTIVE") return "destructive" as const;
  return "secondary" as const;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function PageTable<Row>({
  columns,
  rows,
  total,
  page,
  pageSize,
}: {
  columns: DataTableProps<Row>["columns"];
  rows: Row[];
  total: number;
  page: number;
  pageSize: number;
}) {
  const onPaginationChange = useUrlPagination(page, pageSize);
  return (
    <DataTable
      key={`${page}-${pageSize}`}
      columns={columns}
      data={rows}
      showSearch={false}
      manualPagination
      pageCount={Math.max(1, Math.ceil(total / pageSize))}
      rowCount={total}
      initialPageIndex={page}
      initialPageSize={pageSize}
      pageSizeOptions={[10, 20, 50]}
      onPaginationChange={onPaginationChange}
      emptyTitle="No records match these filters"
      emptyDescription="Try a different search or status filter."
    />
  );
}

export function PlatformDirectoryTable(props: DirectoryProps) {
  if (props.kind === "schools") {
    const columns: DataTableProps<SchoolRow>["columns"] = [
      { accessorKey: "name", header: "School", enableSorting: false, cell: ({ row }) => (
        <div className="min-w-40">
          <Link href={`/admin/schools/${row.original.id}`} className="font-medium text-primary hover:underline">
            {row.original.name}
          </Link>
          <p className="text-xs text-muted-foreground">{row.original.schoolCode} · {row.original.slug}</p>
        </div>
      ) },
      { accessorKey: "status", header: "Status", enableSorting: false, cell: ({ row }) => (
        <Badge variant={statusVariant(row.original.status)}>{row.original.status}</Badge>
      ) },
      { id: "location", header: "Location", enableSorting: false, cell: ({ row }) => (
        <span>{[row.original.city, row.original.stateProvince].filter(Boolean).join(", ") || "Not provided"}</span>
      ) },
      { accessorKey: "branchCount", header: "Branches", enableSorting: false },
      { accessorKey: "primaryBranchName", header: "Primary branch", enableSorting: false, cell: ({ row }) => row.original.primaryBranchName ?? "Not set" },
      { accessorKey: "createdAt", header: "Created", enableSorting: false, cell: ({ row }) => formatDate(row.original.createdAt) },
    ];
    return <PageTable columns={columns} rows={props.rows} total={props.total} page={props.page} pageSize={props.pageSize} />;
  }

  if (props.kind === "branches") {
    const columns: DataTableProps<BranchRow>["columns"] = [
      { accessorKey: "name", header: "Branch", enableSorting: false, cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.name}</p>
          <p className="text-xs text-muted-foreground">{row.original.code}</p>
        </div>
      ) },
      { accessorKey: "schoolName", header: "School", enableSorting: false },
      { id: "location", header: "Location", enableSorting: false, cell: ({ row }) => (
        <span>{[row.original.city, row.original.stateProvince].filter(Boolean).join(", ") || "Not provided"}</span>
      ) },
      { accessorKey: "isPrimary", header: "Primary", enableSorting: false, cell: ({ row }) => row.original.isPrimary ? "Yes" : "No" },
      { accessorKey: "isActive", header: "Status", enableSorting: false, cell: ({ row }) => (
        <Badge variant={row.original.isActive ? "success" : "secondary"}>{row.original.isActive ? "Active" : "Inactive"}</Badge>
      ) },
      { accessorKey: "createdAt", header: "Created", enableSorting: false, cell: ({ row }) => formatDate(row.original.createdAt) },
    ];
    return <PageTable columns={columns} rows={props.rows} total={props.total} page={props.page} pageSize={props.pageSize} />;
  }

  if (props.kind === "websites") {
    const columns: DataTableProps<WebsiteRow>["columns"] = [
      { accessorKey: "schoolName", header: "School", enableSorting: false },
      { accessorKey: "pageCount", header: "Configured pages", enableSorting: false },
      { accessorKey: "publishedPageCount", header: "Published pages", enableSorting: false },
      { accessorKey: "draftPageCount", header: "Draft pages", enableSorting: false },
      { accessorKey: "hasTheme", header: "Theme", enableSorting: false, cell: ({ row }) => row.original.hasTheme ? "Configured" : "Not configured" },
      { accessorKey: "updatedAt", header: "Configuration updated", enableSorting: false, cell: ({ row }) => formatDate(row.original.updatedAt) },
    ];
    return <PageTable columns={columns} rows={props.rows} total={props.total} page={props.page} pageSize={props.pageSize} />;
  }

  const columns: DataTableProps<DomainRow>["columns"] = [
    { accessorKey: "hostname", header: "Hostname", enableSorting: false, cell: ({ row }) => (
      <div>
        <p className="font-medium">{row.original.hostname}</p>
        <p className="text-xs text-muted-foreground">{row.original.type.replaceAll("_", " ")}</p>
      </div>
    ) },
    { accessorKey: "schoolName", header: "School", enableSorting: false },
    { accessorKey: "verificationStatus", header: "Verification", enableSorting: false, cell: ({ row }) => (
      <Badge variant={statusVariant(row.original.verificationStatus)}>{row.original.verificationStatus}</Badge>
    ) },
    { accessorKey: "storedCertificateStatus", header: "Stored certificate state", enableSorting: false },
    { accessorKey: "isPrimary", header: "Primary", enableSorting: false, cell: ({ row }) => row.original.isPrimary ? "Yes" : "No" },
    { accessorKey: "createdAt", header: "Registered", enableSorting: false, cell: ({ row }) => formatDate(row.original.createdAt) },
  ];
  return <PageTable columns={columns} rows={props.rows} total={props.total} page={props.page} pageSize={props.pageSize} />;
}
