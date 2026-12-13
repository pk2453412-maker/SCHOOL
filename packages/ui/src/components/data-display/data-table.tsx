"use client";

import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, Columns3, Download } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn";
import { Button } from "../button";
import { Card } from "../card";
import { ErrorState, TableSkeleton, EmptyState } from "../feedback";
import { Checkbox } from "../primitives/checkbox";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "../overlays/dropdown-menu";
import { SearchInput } from "../forms/search-input";
import { NativeSelect } from "../primitives/select";
import { downloadCsv, type CsvColumn } from "../../lib/csv";

export interface DataTableProps<TData extends RowData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  searchPlaceholder?: string;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  initialPageIndex?: number;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  enableSelection?: boolean;
  renderBulkActions?: (selectedRows: TData[], clearSelection: () => void) => ReactNode;
  renderRowActions?: (row: TData) => ReactNode;
  onRowClick?: (row: TData) => void;
  manualPagination?: boolean;
  pageCount?: number;
  rowCount?: number;
  onPaginationChange?: OnChangeFn<PaginationState>;
  manualFiltering?: boolean;
  onGlobalFilterChange?: (value: string) => void;
  showSearch?: boolean;
  className?: string;
  filters?: ReactNode;
  tableMaxHeight?: string;
  csvExport?: { filename: string; columns: CsvColumn<TData>[] };
  initialColumnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>;
}

export function DataTable<TData extends RowData>({
  columns,
  data,
  searchPlaceholder = "Search records",
  loading = false,
  error,
  onRetry,
  emptyTitle = "No records found",
  emptyDescription = "Try changing your search or filters.",
  initialPageIndex = 0,
  initialPageSize = 10,
  pageSizeOptions = [10, 20, 50],
  enableSelection = false,
  renderBulkActions,
  renderRowActions,
  onRowClick,
  manualPagination = false,
  pageCount,
  rowCount,
  onPaginationChange,
  manualFiltering = false,
  onGlobalFilterChange,
  showSearch = true,
  className,
  filters,
  tableMaxHeight = "min(70vh, 42rem)",
  csvExport,
  initialColumnFilters = [],
  onColumnFiltersChange,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(initialColumnFilters);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [globalFilter, setGlobalFilter] = useState("");
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: initialPageIndex,
    pageSize: initialPageSize,
  });

  const selectionColumn = useMemo<ColumnDef<TData, unknown>>(
    () => ({
      id: "select",
      enableHiding: false,
      header: ({ table }) => (
        <Checkbox
          aria-label="Select all rows on this page"
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked === true)}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Select row ${row.index + 1}`}
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(checked === true)}
        />
      ),
    }),
    [],
  );

  const actionColumn = useMemo<ColumnDef<TData, unknown> | undefined>(
    () =>
      renderRowActions
        ? {
            id: "actions",
            enableHiding: false,
            header: () => <span className="sr-only">Row actions</span>,
            cell: ({ row }) => renderRowActions(row.original),
          }
        : undefined,
    [renderRowActions],
  );

  const tableColumns = useMemo(
    () => [
      ...(enableSelection ? [selectionColumn] : []),
      ...columns,
      ...(actionColumn ? [actionColumn] : []),
    ],
    [actionColumn, columns, enableSelection, selectionColumn],
  );

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: { sorting, columnVisibility, rowSelection, globalFilter, pagination, columnFilters },
    enableRowSelection: enableSelection,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnFiltersChange: (updater) => {
      setColumnFilters(updater);
      onColumnFiltersChange?.(updater);
    },
    onRowSelectionChange: setRowSelection,
    onGlobalFilterChange: (updater) => {
      const next = typeof updater === "function" ? updater(globalFilter) : updater;
      setGlobalFilter(next);
      onGlobalFilterChange?.(next);
    },
    onPaginationChange: (updater) => {
      setPagination(updater);
      onPaginationChange?.(updater);
    },
    manualPagination,
    manualFiltering,
    pageCount,
    rowCount,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: manualFiltering ? undefined : getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: manualPagination ? undefined : getPaginationRowModel(),
  });

  const selectedRows = table.getSelectedRowModel().rows.map((row) => row.original);
  const totalRows = manualPagination ? rowCount ?? data.length : table.getFilteredRowModel().rows.length;
  const firstRow = totalRows === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const lastRow = Math.min((pagination.pageIndex + 1) * pagination.pageSize, totalRows);

  return (
    <div className={cn("space-y-3", className)}>
      {filters}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {showSearch ? (
          <SearchInput
            value={globalFilter}
            onValueChange={(value) => {
              setGlobalFilter(value);
              onGlobalFilterChange?.(value);
              setPagination((current) => ({ ...current, pageIndex: 0 }));
            }}
            placeholder={searchPlaceholder}
            className="sm:max-w-xs"
          />
        ) : <span />}
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          {selectedRows.length > 0 && renderBulkActions?.(selectedRows, () => table.resetRowSelection())}
          {csvExport && (
            <Button
              variant="outline"
              size="sm"
              leadingIcon={<Download aria-hidden="true" size={14} />}
              onClick={() =>
                downloadCsv(
                  table.getFilteredRowModel().rows.map((row) => row.original),
                  csvExport.columns,
                  csvExport.filename,
                )
              }
            >
              Export CSV
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" leadingIcon={<Columns3 aria-hidden="true" size={15} />}>
                Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" aria-label="Toggle table columns">
              {table.getAllLeafColumns().filter((column) => column.getCanHide()).map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={column.getIsVisible()}
                  onCheckedChange={(visible) => column.toggleVisibility(visible)}
                >
                  {typeof column.columnDef.header === "string" ? column.columnDef.header : column.id}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton /></div>
        ) : error ? (
          <div className="p-4"><ErrorState title="Unable to load records" description={error} onRetry={onRetry} /></div>
        ) : table.getRowModel().rows.length === 0 ? (
          <div className="p-4"><EmptyState title={emptyTitle} description={emptyDescription} /></div>
        ) : (
          <div className="overflow-auto" style={{ maxHeight: tableMaxHeight }}>
            <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
              <thead className="sticky top-0 z-[var(--z-sticky)] bg-card">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id} className="border-b border-border">
                    {headerGroup.headers.map((header) => {
                      const sorted = header.column.getIsSorted();
                      const ariaSort = sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none";
                      return (
                        <th key={header.id} scope="col" aria-sort={ariaSort} className="h-10 px-4 text-xs font-medium text-muted-foreground">
                          {header.isPlaceholder ? null : header.column.getCanSort() ? (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                              onClick={header.column.getToggleSortingHandler()}
                              aria-label={`Sort by ${typeof header.column.columnDef.header === "string" ? header.column.columnDef.header : header.column.id}`}
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {sorted === "asc" ? <ArrowUp aria-hidden="true" size={13} /> : sorted === "desc" ? <ArrowDown aria-hidden="true" size={13} /> : <ArrowUpDown aria-hidden="true" size={13} />}
                            </button>
                          ) : (
                            flexRender(header.column.columnDef.header, header.getContext())
                          )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={cn(
                      "border-b border-border last:border-0 hover:bg-muted/50",
                      onRowClick && "cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring",
                    )}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={() => onRowClick?.(row.original)}
                    onKeyDown={(event) => {
                      if (
                        onRowClick &&
                        event.target === event.currentTarget &&
                        (event.key === "Enter" || event.key === " ")
                      ) {
                        event.preventDefault();
                        onRowClick(row.original);
                      }
                    }}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 align-middle text-foreground">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {!loading && !error && table.getFilteredRowModel().rows.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground" aria-live="polite">
            Showing {firstRow}–{lastRow} of {totalRows}
          </p>
          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <NativeSelect
              aria-label="Rows per page"
              className="w-auto"
              value={pagination.pageSize}
              onChange={(event) => table.setPageSize(Number(event.currentTarget.value))}
            >
              {pageSizeOptions.map((size) => <option key={size} value={size}>{size} per page</option>)}
            </NativeSelect>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous page"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <ArrowLeft aria-hidden="true" size={15} />
              </Button>
              <span className="min-w-16 text-center text-xs text-muted-foreground">
                {pagination.pageIndex + 1} / {Math.max(table.getPageCount(), 1)}
              </span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Next page"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <ArrowRight aria-hidden="true" size={15} />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
