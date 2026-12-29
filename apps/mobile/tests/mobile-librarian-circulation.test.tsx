// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, getQueriesForElement } from "@testing-library/dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ScanDesk from "../app/(librarian)/scan";
const state = vi.hoisted(() => ({
  mode: "issue",
  offline: false,
  get: vi.fn(),
  post: vi.fn(),
  granted: true,
}));
vi.mock("@/api/session-client", () => ({ mobileApi: { get: state.get, post: state.post } }));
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
        capabilities: { permissions: ["library.view", "library.issue", "library.return"] },
      },
    }),
}));
vi.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ mode: state.mode }),
  useRouter: () => ({}),
  useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
}));
vi.mock("expo-camera", () => ({
  useCameraPermissions: () => [
    { granted: state.granted, canAskAgain: true },
    async () => ({ granted: state.granted }),
  ],
  CameraView: ({ onBarcodeScanned }: { onBarcodeScanned: (event: { data: string }) => void }) => (
    <button
      onClick={() => {
        onBarcodeScanned({ data: "LIB:AC-11" });
        onBarcodeScanned({ data: "LIB:AC-11" });
      }}
    >
      Capture
    </button>
  ),
}));
vi.mock("@/design-system", () => {
  const Container = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  return {
    AppScreen: Container,
    AppText: Container,
    SurfaceGroup: Container,
    AppHeader: () => null,
    AppButton: ({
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
    ),
    TextInputField: ({
      value,
      onChangeText,
    }: {
      value: string;
      onChangeText: (value: string) => void;
    }) => <input value={value} onChange={(e) => onChangeText(e.target.value)} />,
    SelectInput: ({ onSelect }: { onSelect: (s: string) => void }) => (
      <button onClick={() => onSelect("DAMAGED")}>Damaged</button>
    ),
    ConfirmationDialog: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
      visible ? (
        <button
          onClick={() => {
            onConfirm();
            onConfirm();
          }}
        >
          Confirm
        </button>
      ) : null,
    StatusIndicator: ({ label }: { label: string }) => <span>{label}</span>,
    SectionHeader: () => null,
    ListSkeleton: () => null,
    EmptyState: ({ title }: { title: string }) => <span>{title}</span>,
    useAppTheme: () => ({ spacing: {}, colors: {} }),
  };
});
vi.mock("@/features/librarian/MemberPicker", () => ({
  MemberPicker: ({ onSelect }: { onSelect: (id: string) => void }) => (
    <button onClick={() => onSelect("m")}>Select member</button>
  ),
}));
vi.mock(
  "lucide-react-native",
  () =>
    new Proxy(
      {},
      {
        get: (_, key) => (key === "then" ? undefined : () => null),
        has: (_, key) => typeof key === "string" && key !== "then",
      },
    ),
);
vi.mock("react-native-svg", () => ({ SvgXml: () => null, default: () => null }));

const copy = {
  id: "c",
  title: "The Blue Umbrella",
  accessionNumber: "AC-11",
  libraryId: "lib",
  priorityMemberId: "m",
  status: "RESERVED",
  condition: "GOOD",
};
const loan = {
  id: "loan",
  dueAt: "2026-12-30T00:00:00.000Z",
  renewalDueAt: "2027-01-13",
  memberName: "Riya",
  fineQuote: { amountMinor: "500", currencyCode: "INR" },
};
const details = {
  member: {
    id: "m",
    status: "ACTIVE",
    displayName: "Riya",
    validFrom: "2026-01-01",
    libraryId: "lib",
  },
  schoolDate: "2026-12-28",
  issueDueAt: "2027-01-11",
  policy: { loanDays: 14 },
  eligibility: { remainingCapacity: 1 },
};
let root: ReturnType<typeof createRoot>;
function mount(mode: string) {
  state.mode = mode;
  const div = document.createElement("div");
  document.body.appendChild(div);
  root = createRoot(div);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <ScanDesk />
      </QueryClientProvider>,
    ),
  );
  const ui = getQueriesForElement(div);
  async function click(text: string) {
    await act(async () => {
      fireEvent.click(ui.getByText(text));
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
  }
  return { ui, click };
}
describe("Native circulation", () => {
  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.resetAllMocks();
    state.offline = false;
    state.granted = true;
  });
  it("reads one camera result, issues a matching hold once and clears the member", async () => {
    state.get.mockResolvedValueOnce({ copy }).mockResolvedValueOnce(details);
    state.post.mockResolvedValue({ loan });
    const { ui, click } = mount("issue");
    await click("Open camera");
    await click("Capture");
    expect(state.get).toHaveBeenCalledTimes(1);
    expect(state.get.mock.calls[0]![0]).toContain("code=AC-11");
    await click("Select member");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 16));
    });
    await click("Issue book");
    await click("Confirm");
    expect(state.post).toHaveBeenCalledTimes(1);
    expect(state.post).toHaveBeenCalledWith(expect.stringContaining("/loans/issue"), {
      copyId: "c",
      memberId: "m",
      idempotencyKey: expect.any(String),
    });
    expect(ui.getByText("Book issued")).toBeTruthy();
    await click("Scan another");
    expect(ui.queryByText("Riya")).toBeNull();
  });
  it.each(["return", "renew"])(
    "checks %s confirmation after permission denial and manual lookup",
    async (mode) => {
      state.granted = false;
      state.get.mockResolvedValueOnce({ copy: { ...copy, status: "ON_LOAN" }, activeLoan: loan });
      state.post.mockResolvedValue({ loan, currencyCode: "INR", fineQuote: loan.fineQuote });
      const { ui, click } = mount(mode);
      await click("Open camera");
      expect(ui.getByText(/Camera access is off/)).toBeTruthy();
      act(() => {
        fireEvent.change(ui.getByRole("textbox"), { target: { value: "AC-11" } });
      });
      await act(async () => {
        fireEvent.click(ui.getByRole("button", { name: "Find copy" }));
      });
      if (mode === "return") {
        await click("Return book");
        expect(ui.queryByText("Confirm")).toBeNull();
        await click("Damaged");
        await click("Return book");
      } else {
        expect(ui.getByText(/New due date/)).toBeTruthy();
        await click("Renew loan");
      }
      await click("Confirm");
      expect(state.post).toHaveBeenCalledTimes(1);
      expect(state.post).toHaveBeenCalledWith(
        expect.stringContaining("/loans/loan/" + mode),
        mode === "return" ? { condition: "DAMAGED" } : { expectedDueAt: loan.dueAt },
      );
      expect(ui.getByText(mode === "return" ? "Book returned" : "Loan renewed")).toBeTruthy();
    },
  );
  it("prevents offline scans", async () => {
    state.offline = true;
    const { ui, click } = mount("renew");
    await click("Open camera");
    expect(ui.queryByText("Capture")).toBeNull();
    expect(state.get).not.toHaveBeenCalled();
  });
});
