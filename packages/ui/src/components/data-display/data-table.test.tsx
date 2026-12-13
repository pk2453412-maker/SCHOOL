import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DataTableProps } from "./data-table";
import { DataTable } from "./data-table";
import { describe, expect, it, vi } from "vitest";

type Row = { name: string; status: string };

const rows: Row[] = [
  { name: "Cedar Grove", status: "Active" },
  { name: "Alder Park", status: "Review" },
  { name: "Birch Hill", status: "Active" },
];

const columns = [
  { accessorKey: "name", header: "School" },
  { accessorKey: "status", header: "Status" },
] satisfies DataTableProps<Row>["columns"];

describe("DataTable", () => {
  it("sorts rows when a sortable column header is activated", async () => {
    const user = userEvent.setup();
    render(<DataTable columns={columns} data={rows} initialPageSize={5} />);

    await user.click(screen.getByRole("button", { name: "Sort by School" }));
    const dataRows = screen.getAllByRole("row").slice(1);
    expect(within(dataRows[0]).getByText("Alder Park")).toBeInTheDocument();
    expect(within(dataRows[1]).getByText("Birch Hill")).toBeInTheDocument();
  });

  it("filters rows and reports the filtered result count", async () => {
    const user = userEvent.setup();
    render(<DataTable columns={columns} data={rows} />);

    await user.type(screen.getByPlaceholderText("Search records"), "Cedar");
    expect(await screen.findByText("Cedar Grove")).toBeInTheDocument();
    expect(screen.queryByText("Alder Park")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1–1 of 1")).toBeInTheDocument();
  });

  it("shows an empty state when filtering removes every row", async () => {
    const user = userEvent.setup();
    render(
      <DataTable
        columns={columns}
        data={rows}
        emptyTitle="No matching schools"
      />,
    );

    await user.type(screen.getByPlaceholderText("Search records"), "not found");
    expect(await screen.findByText("No matching schools")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("paginates rows and supports row selection actions", async () => {
    const user = userEvent.setup();
    const bulkAction = vi.fn();
    render(
      <DataTable
        columns={columns}
        data={rows}
        initialPageSize={2}
        pageSizeOptions={[2]}
        enableSelection
        renderBulkActions={(selected, clearSelection) => (
          <button type="button" onClick={() => { bulkAction(selected); clearSelection(); }}>
            Bulk action ({selected.length})
          </button>
        )}
      />,
    );

    await user.click(screen.getByRole("checkbox", { name: "Select row 1" }));
    await user.click(screen.getByRole("button", { name: "Bulk action (1)" }));
    expect(bulkAction).toHaveBeenCalledWith([rows[0]]);
    expect(screen.getByText("Showing 1–2 of 3")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Birch Hill")).toBeInTheDocument();
    expect(screen.getByText("Showing 3–3 of 3")).toBeInTheDocument();
  });

  it("initializes the displayed page for server-paginated rows", () => {
    render(
      <DataTable
        columns={columns}
        data={[rows[2]]}
        manualPagination
        initialPageIndex={1}
        initialPageSize={2}
        pageCount={2}
        rowCount={3}
        showSearch={false}
      />,
    );

    expect(screen.getByText("Birch Hill")).toBeInTheDocument();
    expect(screen.getByText("Showing 3–3 of 3")).toBeInTheDocument();
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
  });
});
