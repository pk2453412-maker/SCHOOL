import { createElement } from "react";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { PortalLocaleProvider } from "./PortalLocaleProvider";
import { PwaServiceWorkerRegistration } from "./PwaServiceWorkerRegistration";
import { ParentContextProvider, useParentContext } from "../parent-portal/ParentContextProvider";
import type { ParentLinkedChild } from "../parent-portal/parent-portal-config";
import { ParentPageHeader, ParentEmptyState } from "../parent-portal/ParentPrimitives";

const path = vi.hoisted(() => ({ current: "/portal/parent" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));
function Selection() {
  const { activeChildId, setActiveChildId } = useParentContext();
  return createElement("button", { onClick: () => setActiveChildId("two") }, activeChildId);
}
const key = "arclivo.parent.activeChildId:school";
function show(client: QueryClient) {
  const children = ["one", "two"].map((id) => ({ id }) as ParentLinkedChild);
  return render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        ParentContextProvider,
        {
          schoolId: "school",
          initialContext: {
            guardianName: null,
            guardianPhone: null,
            guardianEmail: null,
            schoolLogoUrl: null,
            schoolTimezone: "Asia/Kolkata",
            children,
          },
        },
        createElement(Selection),
      ),
    ),
  );
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});
describe("Parent release checks", () => {
  it("restores only a linked child and removes parent queries on switching", async () => {
    localStorage.setItem(key, "unlinked");
    const client = new QueryClient();
    client.setQueryData(["parent-fees", "one"], "private");
    client.setQueryData(["school"], "public");
    const ui = show(client);
    fireEvent.click(await screen.findByText("one"));
    await screen.findByText("two");
    expect(client.getQueryData(["parent-fees", "one"])).toBeUndefined();
    expect(client.getQueryData(["school"])).toBe("public");
    ui.unmount();
    show(client);
    await screen.findByText("two");
  });
  it("supports storage-disabled sessions without losing the switcher", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw Error("Storage blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw Error("Storage blocked");
    });
    show(new QueryClient());
    fireEvent.click(await screen.findByText("one"));
    await screen.findByText("two");
  });
  it("applies Hindi to headings, empty states and document language", async () => {
    localStorage.setItem("arclivo.portal.language", "hi");
    render(
      <PortalLocaleProvider>
        <ParentPageHeader title="Teacher Communication" />
        <ParentEmptyState title="No conversations yet" />
      </PortalLocaleProvider>,
    );
    await screen.findByRole("heading", { name: "शिक्षक संवाद" });
    await screen.findByText("अभी कोई बातचीत नहीं है");
    await waitFor(() => expect(document.documentElement.lang).toBe("hi"));
  });
  it("registers only the applicable PWA scope after client navigation", () => {
    const register = vi.fn().mockResolvedValue({});
    vi.stubGlobal("navigator", { serviceWorker: { register } });
    path.current = "/";
    const view = render(createElement(PwaServiceWorkerRegistration));
    expect(register).not.toHaveBeenCalled();
    for (const scope of ["/portal/", "/app/"]) {
      path.current = scope + "parent";
      view.rerender(createElement(PwaServiceWorkerRegistration));
      expect(register).toHaveBeenLastCalledWith("/sw.js", { scope, updateViaCache: "none" });
    }
  });
});
