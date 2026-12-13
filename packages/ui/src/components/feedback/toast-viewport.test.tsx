import "@testing-library/jest-dom/vitest";
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { ToastViewport } from "./toast-viewport";

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

describe("ToastViewport", () => {
  afterEach(() => {
    toast.dismiss();
  });

  it("announces success feedback through the shared toast viewport", async () => {
    render(<ToastViewport />);
    await act(async () => {
      toast.success("Sample preferences saved");
    });

    expect(await screen.findByText("Sample preferences saved")).toBeInTheDocument();
  });
});
