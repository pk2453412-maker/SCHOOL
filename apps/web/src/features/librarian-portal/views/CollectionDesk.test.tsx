import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { CollectionDesk, type CollectionSection } from "./CollectionDesk";

const request = vi.hoisted(() => vi.fn());
vi.mock("../LibraryClientApi", () => ({ libraryFetch: request }));
const lib = { id: "lib", name: "Main Campus" };
const copy = {
  id: "c1",
  library: lib,
  status: "ON_LOAN",
  condition: "GOOD",
  barcode: "BC-123",
  accessionNumber: "AC-123",
  edition: { id: "e1", title: { id: "b1", title: "Malgudi Days" } },
};
const book = {
  id: "b1",
  title: "Malgudi Days",
  authors: [{ author: { name: "R. K. Narayan" } }],
  editions: [{ id: "e1", copies: [copy] }],
  counts: { total: 2, available: 1, onLoan: 1 },
};
const member = {
  id: "m1",
  libraryId: "lib",
  membershipNo: "M-10",
  displayName: "Riya",
  memberType: "STUDENT",
  updatedAt: "2026-12-27T00:00:00.000Z",
  student: { preferredDisplayName: "Riya" },
  status: "ACTIVE",
  validFrom: "2026-03-01",
};
const profile = {
  member,
  loans: [],
  reservations: [],
  policy: { maxLoans: 3, loanDays: 14, maxRenewals: 2 },
  eligibility: { activeLoanCount: 1, remainingCapacity: 2, overdueCount: 0 },
};
const writes = () => request.mock.calls.filter(([, options]) => options?.method);
function mount(
  section: CollectionSection,
  permissions = ["library.view", "library.manage_books"],
  search = "",
) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PortalLocaleProvider>
        <CollectionDesk
          section={section}
          scope="school"
          permissions={permissions}
          search={search}
        />
      </PortalLocaleProvider>
    </QueryClientProvider>,
  );
}
const click = async (label: string) => fireEvent.click(await screen.findByText(label));
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
describe("Library collection", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockImplementation(async (path: string, opts?: { method: string }) => {
      const api = new URL(path, "http://localhost");
      const key = api.pathname.split("/library/")[1];
      if (key === "libraries") return { libraries: [lib, { id: "b", name: "Junior" }] };
      if (key === "books")
        return opts?.method ? { edition: { titleId: book.id } } : { books: [book] };
      if (key === "books/b1") return { book };
      if (key === "categories") return { categories: [] };
      if (key === "copies") return { copies: [copy] };
      if (key === "members") return opts?.method ? { member } : { members: [member] };
      if (key === "members/candidates")
        return {
          candidates: [{ id: "person", name: "Maya", code: "ADM-25" }],
          schoolDate: "2026-12-29",
          nextCursor: null,
        };
      if (key === "members/m1") return profile;
      return {};
    });
  });
  it("avoids fetching any collection without library.view", () => {
    mount("catalog", []);
    expect(request).not.toHaveBeenCalled();
    expect(screen.queryByText("Add book")).toBeNull();
  });
  it("finds a barcode and opens a read-only book with its branch stock", async () => {
    mount("catalog", ["library.view"], "BC-123");
    await click(book.title);
    expect(await screen.findByText("AC-123 · BC-123")).toBeTruthy();
    expect(request.mock.calls.some(([p]) => p.includes("books?search=BC-123"))).toBe(true);
    expect(screen.queryByText("Edit book")).toBeNull();
    expect(screen.queryByText("Add copy")).toBeNull();
  });
  it("keeps membership searches and names linked to the library", async () => {
    mount("catalog", undefined, "Riya");
    await click("Riya · M-10");
    await screen.findByText("Borrowing policy");
    expect(request.mock.calls.some(([p]) => p.includes("members?libraryId=lib&search=Riya"))).toBe(
      true,
    );
    await click("Edit member");
    fill("Membership number", "M-12");
    await click("Save member");
    await screen.findByText("Member saved");
    expect(writes()[0]![1]).toMatchObject({
      method: "PATCH",
      body: { updatedAt: member.updatedAt, membershipNo: "M-12", validUntil: null },
    });
  });
  it("validates ISBN before adding a title and navigates to the created title", async () => {
    mount("catalog");
    await click("Add book");
    fill("Book title", "Malgudi Days");
    fill("ISBN", "invalid");
    await click("Save book");
    await screen.findByText("Check the ISBN");
    expect(writes()).toHaveLength(0);
    fill("ISBN", "9780306406157");
    await click("Save book");
    await screen.findByText("Book saved");
    expect(writes()).toHaveLength(1);
    expect(writes()[0]![1].body.title).toBe(book.title);
  });
  it("protects loan condition while permitting a shelf correction", async () => {
    mount("copies");
    await click(book.title);
    await click("Edit copy");
    expect(screen.getByLabelText("Copy condition")).toBeDisabled();
    fill("Shelf", "C-2");
    await click("Save copy");
    await screen.findByText("Copy saved");
    expect(writes()[0]![1]).toEqual({ method: "PATCH", body: { rack: null, shelf: "C-2" } });
  });
  it("selects an eligible student, checks date order and registers against the correct library", async () => {
    mount("members");
    await screen.findByText("Riya");
    await click("Add member");
    fill("Search people", "Maya");
    await click("Maya · ADM-25");
    fill("Membership number", "ST-34");
    fill("Valid until", "2025-01-01");
    await click("Save member");
    await screen.findByText("Expiry cannot precede the start date");
    expect(writes()).toHaveLength(0);
    fill("Valid until", "2027-01-01");
    await click("Save member");
    await screen.findByText("Member saved");
    expect(writes()[0]![1].body).toMatchObject({
      libraryId: "lib",
      studentId: "person",
      membershipNo: "ST-34",
      validFrom: "2026-12-29",
    });
  });
  it("fetches another page and discards it after selecting a new library", async () => {
    const original = request.getMockImplementation()!;
    request.mockImplementation(async (path: string, opts: unknown) => {
      if (!path.includes("members?")) return original(path, opts);
      return {
        members: path.includes("libraryId=b")
          ? []
          : path.includes("cursor=")
            ? [member]
            : Array.from({ length: 25 }, (_, i) => ({
                ...member,
                id: "m-" + i,
                student: { preferredDisplayName: "Row " + i },
              })),
      };
    });
    mount("members");
    await click("Load more");
    await screen.findByText("Riya");
    expect(request.mock.calls.some(([p]) => p.includes("cursor=m-24"))).toBe(true);
    fill("Library", "b");
    await waitFor(() => expect(screen.queryByText("Riya")).toBeNull());
    await screen.findByText("No members found");
  });
});
