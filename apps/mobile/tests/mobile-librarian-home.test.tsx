// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, getQueriesForElement } from "@testing-library/dom";
import Home from "../app/(librarian)/index";

const state = vi.hoisted(() => ({
  push: vi.fn(),
  view: true,
  issue: true,
  returns: true,
  libraries: 1,
  offline: false,
}));
vi.mock("expo-router", () => ({ useRouter: () => ({ push: state.push }) }));
vi.mock("@/api/session-client", () => ({ mobileApi: {} }));
vi.mock("@/features/librarian/use-library-offline", () => ({
  useLibraryOffline: () => state.offline,
}));
vi.mock("@/features/librarian/library-api", () => ({
  useLibraryAccess: () => ({ ...state, scope: ["school", "branch"] }),
  useLibraries: () => ({ data: { libraries: [{ name: "Main campus" }] } }),
}));
vi.mock("@/features/librarian/library-locale", () => ({
  useLibraryLocale: () => ({ language: "en", t: (s: string) => s }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({
    data: {
      overview: {
        libraries: state.libraries,
        issuedToday: 38,
        returnedToday: 31,
        dueToday: 27,
        overdueLoans: 19,
        lostOrDamagedCopies: 4,
        readyReservations: 11,
        recentLoans: [],
        timezone: "Asia/Kolkata",
        asOf: "2026-12-14T04:11:00Z",
      },
    },
  }),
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

function render() {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(<Home />));
  return { root, ui: getQueriesForElement(div) };
}
describe("Android library home", () => {
  afterEach(() => {
    document.body.replaceChildren();
    Object.assign(state, { view: true, issue: true, returns: true, libraries: 1, offline: false });
    state.push.mockReset();
  });
  it("links circulation shortcuts and the attention queue to the right actions", () => {
    const { root, ui } = render();
    try {
      expect(ui.getByText("38")).toBeTruthy();
      for (const [name, mode] of [
        ["Issue book", "issue"],
        ["Return book", "return"],
        ["Renew loan", "renew"],
        ["Scan book", "copy"],
      ] as const) {
        fireEvent.click(ui.getByRole("button", { name }));
        expect(state.push).toHaveBeenLastCalledWith({
          pathname: "/(librarian)/scan",
          params: { mode },
        });
      }
      fireEvent.click(ui.getByText("Overdue books"));
      expect(state.push).toHaveBeenLastCalledWith({
        pathname: "/(librarian)/loans",
        params: { filter: "overdue" },
      });
    } finally {
      act(() => root.unmount());
    }
  });
  it("hides write actions for a read-only librarian and marks cached data offline", () => {
    state.issue = false;
    state.returns = false;
    state.offline = true;
    const { root, ui } = render();
    try {
      expect(ui.getByText(/Offline/)).toBeTruthy();
      expect(ui.queryByText("Issue")).toBeNull();
      expect(ui.queryByText("Return")).toBeNull();
      expect(ui.queryByText("Renew")).toBeNull();
    } finally {
      act(() => root.unmount());
    }
  });
  it.each([
    [false, 1],
    [true, 0],
  ])("does not expose cached counts without access or a library", (view, libraries) => {
    state.view = view;
    state.libraries = libraries;
    const { root, ui } = render();
    try {
      expect(ui.getByText("Library access unavailable")).toBeTruthy();
      expect(ui.queryByText("38")).toBeNull();
    } finally {
      act(() => root.unmount());
    }
  });
});
