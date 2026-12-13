import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "./app-shell";
import { TooltipProvider } from "../primitives/tooltip";

const { setTheme } = vi.hoisted(() => ({ setTheme: vi.fn() }));

vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: "light", resolvedTheme: "light", setTheme }),
}));

const navigation = [
  {
    id: "main",
    label: "Main",
    items: [{ id: "dashboard", label: "Dashboard", href: "/dashboard", icon: "dashboard" as const }],
  },
];

function renderShell() {
  return render(
    <TooltipProvider>
      <AppShell
        navigation={navigation}
        currentPath="/dashboard"
        commandItems={[]}
      >
        <h1>Dashboard content</h1>
      </AppShell>
    </TooltipProvider>,
  );
}

describe("AppShell", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("persists sidebar collapse and exposes an expand control", async () => {
    renderShell();

    await screen.findByRole("link", { name: "Dashboard" });
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(window.localStorage.getItem("arclivo:sidebar-collapsed")).toBe("true");
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("opens and closes the mobile navigation drawer", async () => {
    renderShell();

    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(await screen.findByRole("dialog", { name: "Primary navigation" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close panel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Primary navigation" })).not.toBeInTheDocument();
    });
  });
});
