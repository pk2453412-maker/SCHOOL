import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { CommandPalette, type CommandPaletteItem } from "./command-palette";

function PaletteHarness({ action }: { action(): void }) {
  const [open, setOpen] = useState(false);
  const items: CommandPaletteItem[] = [
    { id: "sample-action", label: "Run sample action", group: "Actions", action },
  ];
  return <CommandPalette items={items} open={open} onOpenChange={setOpen} />;
}

describe("CommandPalette", () => {
  it("opens on the Ctrl+K shortcut and invokes a selected action", async () => {
    const action = vi.fn();
    render(<PaletteHarness action={action} />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Run sample action"));
    expect(action).toHaveBeenCalledOnce();
  });
});
