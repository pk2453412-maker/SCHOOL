"use client";

import { useCallback, useMemo, useState } from "react";
import type { DataTableProps } from "@arclivo/ui";
import {
  ActiveFilterChips,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ClearFiltersButton,
  DataTable,
  FilterBar,
  StatusFilter,
} from "@arclivo/ui";
import { toast } from "sonner";

type DemoSchool = {
  name: string;
  region: string;
  students: number;
  status: "Active" | "Paused" | "Review";
};

const demoSchools: DemoSchool[] = [
  { name: "Cedar Grove Academy", region: "North", students: 842, status: "Active" },
  { name: "Harborview School", region: "Coastal", students: 615, status: "Active" },
  { name: "Meadowfield Learning Center", region: "Central", students: 427, status: "Review" },
  { name: "Summit Ridge School", region: "North", students: 1_024, status: "Active" },
  { name: "Riverstone Preparatory", region: "South", students: 538, status: "Paused" },
  { name: "Willow Park School", region: "Central", students: 319, status: "Active" },
  { name: "Maple Crossing Academy", region: "East", students: 776, status: "Review" },
];

const columns = [
  { accessorKey: "name", header: "School" },
  { accessorKey: "region", header: "Region" },
  { accessorKey: "students", header: "Students" },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.original.status;
      const variant = status === "Active" ? "success" : status === "Paused" ? "secondary" : "warning";
      return <Badge variant={variant}>{status}</Badge>;
    },
  },
] satisfies DataTableProps<DemoSchool>["columns"];

const csvColumns: NonNullable<DataTableProps<DemoSchool>["csvExport"]>["columns"] = [
  { id: "school", header: "School", value: (row) => row.name },
  { id: "region", header: "Region", value: (row) => row.region },
  { id: "students", header: "Students", value: (row) => row.students },
  { id: "status", header: "Status", value: (row) => row.status },
];

export function TablePreview() {
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const search = useCallback((value: string) => setQuery(value), []);
  const filteredData = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return demoSchools.filter((school) => {
      const matchesQuery =
        !normalizedQuery ||
        school.name.toLowerCase().includes(normalizedQuery) ||
        school.region.toLowerCase().includes(normalizedQuery);
      return matchesQuery && (!status || school.status === status);
    });
  }, [query, status]);
  const activeFilters = [
    ...(query ? [{ id: "search", label: "Search", value: query }] : []),
    ...(status ? [{ id: "status", label: "Status", value: status }] : []),
  ];
  const clearFilters = () => {
    setQueryInput("");
    setQuery("");
    setStatus("");
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Search and filter controls</CardTitle>
          <p className="text-xs leading-5 text-muted-foreground">Search is debounced; clear individual filters with the active chips.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <FilterBar
            searchValue={queryInput}
            onSearchChange={setQueryInput}
            onSearch={search}
            searchPlaceholder="Search sample schools"
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <StatusFilter
              value={status}
              options={[
                { label: "Active", value: "Active" },
                { label: "Paused", value: "Paused" },
                { label: "Review", value: "Review" },
              ]}
              onChange={setStatus}
            />
            <ClearFiltersButton onClear={clearFilters} disabled={!queryInput && !query && !status} />
          </FilterBar>
          <ActiveFilterChips
            filters={activeFilters}
            onRemove={(id) => {
              if (id === "search") {
                setQueryInput("");
                setQuery("");
              }
              if (id === "status") setStatus("");
            }}
          />
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={filteredData}
        showSearch={false}
        initialPageSize={5}
        pageSizeOptions={[5, 10, 20]}
        enableSelection
        csvExport={{ filename: "arclivo-sample-schools", columns: csvColumns }}
        renderRowActions={(school) => (
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Inspect ${school.name}`}
            onClick={() => toast.info(`Preview action for ${school.name}; no records changed.`)}
          >
            Inspect
          </Button>
        )}
        renderBulkActions={(selected, clearSelection) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              toast.info(`${selected.length} sample row${selected.length === 1 ? "" : "s"} selected. No records changed.`);
              clearSelection();
            }}
          >
            Sample bulk action ({selected.length})
          </Button>
        )}
        emptyTitle="No matching schools"
        emptyDescription="Adjust or clear the sample filters to see records."
      />
      <p className="text-xs text-muted-foreground">
        Fictional in-memory rows only. CSV export downloads the visible filtered sample data; no ERP records are connected.
      </p>
    </div>
  );
}
