// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, getQueriesForElement } from "@testing-library/dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Acquisition, Reservations } from "@/features/librarian/Operations";
vi.mock("@/features/librarian/MemberPicker", () => ({ MemberPicker: () => null }));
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
    SectionHeader: Container,
    SelectInput: ({
      label,
      options,
      onSelect,
    }: {
      label: string;
      options: { value: string; label: string }[];
      onSelect: (s: string) => void;
    }) => (
      <select aria-label={label} onChange={(e) => onSelect(e.target.value)}>
        <option value="" />
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    ),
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
describe("Native library operations", () => {
  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.resetAllMocks();
    state.offline = false;
    state.permissions = ["library.view", "library.manage_books"];
  });

  it("receives the selected edition with the school currency", async () => {
    state.get.mockImplementation(async (path: string) =>
      path.includes("/books")
        ? { books: [{ title: "Book", editions: [{ id: "edition" }] }] }
        : { acquisitions: [] },
    );
    state.post.mockResolvedValue({ createdCopies: [{ accessionNumber: "QA-12" }] });
    const { fill, click, ui } = await mount(
      <Acquisition
        library={{
          id: "lib",
          name: "Main",
          code: "A",
          schoolDate: "2026-02-01",
          currencyCode: "KWD",
        }}
      />,
    );
    await fill("Choose an edition", "edition");
    await fill("Reference number", "REF-1");
    await fill("Unit cost (KWD)", "3.045");
    await click("Receive copies");
    expect(state.post).toHaveBeenCalledWith(
      "/api/v1/school/library/acquisitions",
      expect.objectContaining({
        libraryId: "lib",
        receivedDate: "2026-02-01",
        items: [expect.objectContaining({ editionId: "edition", unitCostMinor: "3045" })],
      }),
    );
    expect(ui.getByText(/QA-12/)).toBeTruthy();
  });
  it("shows scoped reservations without issue controls to read-only staff", async () => {
    state.permissions = ["library.view"];
    state.get.mockImplementation(async (path: string) =>
      path.includes("/libraries")
        ? { libraries }
        : {
            reservations: [
              {
                id: "r",
                member: { membershipNo: "M1" },
                status: "WAITING",
                edition: { title: { title: "A book" } },
              },
            ],
          },
    );
    const { ui } = await mount(<Reservations />);
    await settle();
    expect(ui.getByText("A book")).toBeTruthy();
    expect(ui.queryByText("Cancel reservation")).toBeNull();
    expect(ui.queryByText("New reservation")).toBeNull();
    expect(state.get.mock.calls[1]?.[0]).toContain("libraryId=lib");
  });
});
