import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it.each([
    ["primary", "bg-primary"],
    ["secondary", "bg-secondary"],
    ["outline", "border-input"],
    ["ghost", "text-foreground"],
    ["destructive", "bg-destructive"],
    ["link", "text-primary"],
    ["success", "bg-success"],
  ] as const)("applies the %s semantic variant", (variant, expectedClass) => {
    render(<Button variant={variant}>Variant sample</Button>);
    expect(screen.getByRole("button", { name: "Variant sample" }).className).toContain(expectedClass);
  });

  it("renders the selected variant and keeps disabled actions inert", () => {
    const onClick = vi.fn();
    render(<Button variant="destructive" disabled onClick={onClick}>Delete sample</Button>);

    const button = screen.getByRole("button", { name: "Delete sample" });
    expect(button).toBeDisabled();
    expect(button.className).toContain("bg-destructive");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("marks loading buttons busy, disables repeated clicks and announces progress", () => {
    const onClick = vi.fn();
    render(
      <Button loading loadingLabel="Saving sample" onClick={onClick}>
        Save
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Saving sample" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
