// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, getQueriesForElement } from "@testing-library/dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Catalog from "../app/(librarian)/catalog";
import { CopyEditor, MemberEditor } from "@/features/librarian/CollectionEditors";
import BookEditor from "../app/(librarian)/book-edit";
const state = vi.hoisted(() => ({
  permissions: ["library.view", "library.manage_books"],
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  push: vi.fn(),
  offline: false,
}));
vi.mock("@/api/session-client", () => ({
  mobileApi: { get: state.get, post: state.post, patch: state.patch },
}));
vi.mock("@/features/librarian/use-library-offline", () => ({
  useLibraryOffline: () => state.offline,
}));
vi.mock("@/features/librarian/library-locale", () => ({
  useLibraryLocale: () => ({ language: "en", t: (s: string) => s }),
}));
vi.mock("@/stores/auth.store", () => ({
  useAuthStore: (selector: (s: object) => unknown) =>
    selector({
      bootstrap: {
        school: { id: "s" },
        branch: {},
        capabilities: { permissions: state.permissions },
      },
    }),
}));
vi.mock("expo-router", () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ push: state.push, replace: state.push, canGoBack: () => false }),
}));
vi.mock("@/design-system", () => {
  const Container = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  const Button = ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  );
  const Field = ({
    label,
    value,
    onChangeText,
  }: {
    label: string;
    value: string;
    onChangeText: (v: string) => void;
  }) => (
    <input
      aria-label={label ?? "Search"}
      value={value}
      onChange={(e) => onChangeText(e.target.value)}
    />
  );
  return {
    AppText: Container,
    AppScreen: Container,
    SurfaceGroup: Container,
    AppButton: Button,
    SearchInput: Field,
    TextInputField: Field,
    ListRow: ({
      title,
      onPress,
      trailing,
    }: {
      title: string;
      onPress: () => void;
      trailing: React.ReactNode;
    }) => (
      <button onClick={onPress}>
        {title}
        {trailing}
      </button>
    ),
    AppHeader: () => null,
    EmptyState: () => null,
    ListSkeleton: () => null,
    SelectInput: () => null,
    StatusIndicator: ({ label }: { label: string }) => <span>{label}</span>,
  };
});
let root: ReturnType<typeof createRoot>;
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 12));
  });
}
async function mount(component: React.ReactNode) {
  const div = document.createElement("div");
  document.body.appendChild(div);
  root = createRoot(div);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await act(async () =>
    root.render(<QueryClientProvider client={client}>{component}</QueryClientProvider>),
  );
  await settle();
  const ui = getQueriesForElement(div);
  async function fill(label: string, value: string) {
    await act(async () => {
      fireEvent.change(ui.getByLabelText(label), { target: { value } });
    });
    await settle();
  }
  async function click(label: string) {
    await act(async () => {
      fireEvent.click(ui.getByText(label));
    });
    await settle();
  }
  return { ui, fill, click };
}
const libraries = [{ id: "lib", name: "Campus" }];
describe("Native library collection", () => {
  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.resetAllMocks();
    state.offline = false;
    state.permissions = ["library.view", "library.manage_books"];
  });
  it("looks up a physical copy with the current search and opens the matching title", async () => {
    state.get.mockImplementation(async (path: string) =>
      path.includes("/libraries")
        ? { libraries }
        : path.includes("/copies")
          ? {
              copies: [
                {
                  id: "c",
                  edition: { title: { id: "b", title: "Wings of Fire" } },
                  status: "AVAILABLE",
                  barcode: "AC-1",
                },
              ],
            }
          : {
              books: [
                {
                  id: "b",
                  title: "Wings of Fire",
                  authors: [],
                  editions: [],
                  counts: { available: 2, total: 3 },
                },
              ],
            },
    );
    state.permissions = ["library.view"];
    const { ui, fill, click } = await mount(<Catalog />);
    expect(ui.queryByText("Add book")).toBeNull();
    expect(ui.getByText("2 / 3 Available")).toBeTruthy();
    await fill("Search", "AC-1");
    await click("Copies");
    await click("Wings of Fire");
    expect(
      state.get.mock.calls.some(
        ([path]) =>
          path.includes("/copies?") &&
          path.includes("libraryId=lib") &&
          path.includes("search=AC-1"),
      ),
    ).toBe(true);
    expect(state.push).toHaveBeenCalledWith(
      expect.objectContaining({ params: { titleId: "b", copyId: "c" } }),
    );
  });
  it("checks the ISBN and saves a book", async () => {
    state.get.mockResolvedValue({ categories: [] });
    const { click, fill, ui } = await mount(<BookEditor />);
    await fill("Book title", "Malgudi Days");
    await fill("ISBN", "12345");
    expect(ui.getByText("Save book").closest("button")?.disabled).toBe(true);
    await fill("ISBN", "978-0-306-40615-7");
    await click("Save book");
    expect(state.post).toHaveBeenCalledWith(
      expect.stringContaining("/books"),
      expect.objectContaining({ title: "Malgudi Days", isbn: "9780306406157" }),
    );
  });
  it("adds a copy to the selected edition", async () => {
    state.get.mockResolvedValue({ libraries });
    const close = vi.fn();
    const { click, fill } = await mount(<CopyEditor editionId="e" close={close} />);
    await fill("Accession number", "AC-1");
    await fill("Barcode", "BC-1");
    await click("Save copy");
    expect(state.post).toHaveBeenCalledWith(
      expect.stringContaining("/copies"),
      expect.objectContaining({
        libraryId: "lib",
        editionId: "e",
        barcode: "BC-1",
        accessionNumber: "AC-1",
      }),
    );
    expect(close).toHaveBeenCalledTimes(1);
  });
  it("registers a member with a school-local start date after checking expiry", async () => {
    state.get.mockResolvedValue({
      candidates: [{ id: "p", name: "Asha", code: "AJ-1" }],
      schoolDate: "2026-12-29",
      nextCursor: null,
    });
    state.post.mockResolvedValue({ member: { id: "new" } });
    const saved = vi.fn();
    const { click, fill, ui } = await mount(
      <MemberEditor libraryId="lib" saved={saved} cancel={vi.fn()} />,
    );
    await fill("Search", "As");
    await click("Asha");
    await fill("Membership number", "A-1");
    await fill("Valid until", "2025-12-29");
    await click("Save member");
    expect(ui.getByText("Expiry cannot precede the start date")).toBeTruthy();
    expect(state.post).not.toHaveBeenCalled();
    await fill("Valid until", "");
    await click("Save member");
    expect(state.post).toHaveBeenCalledWith(
      expect.stringContaining("/members"),
      expect.objectContaining({ studentId: "p", validFrom: "2026-12-29", validUntil: null }),
    );
    expect(saved).toHaveBeenCalledWith("new");
  });
  it("disables updates offline", async () => {
    state.offline = true;
    state.get.mockResolvedValue({ libraries });
    const { ui } = await mount(
      <CopyEditor
        editionId="e"
        close={vi.fn()}
        copy={{
          id: "c",
          shelf: null,
          rack: null,
          status: "AVAILABLE",
          condition: "GOOD",
          accessionNumber: "AC",
          barcode: "BC",
        }}
      />,
    );
    expect(ui.getByText("Save copy").closest("button")?.disabled).toBe(true);
  });
});
