import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "./theme-toggle";

const { setTheme } = vi.hoisted(() => ({ setTheme: vi.fn() }));

vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: "light", setTheme }),
}));

describe("ThemeToggle", () => {
  afterEach(() => {
    setTheme.mockClear();
  });

  it("offers an accessible theme control and advances to dark mode", async () => {
    render(<ThemeToggle />);
    const toggle = await screen.findByRole("button", { name: /current theme: light/i });
    fireEvent.click(toggle);
    expect(setTheme).toHaveBeenCalledWith("dark");
  });
});
