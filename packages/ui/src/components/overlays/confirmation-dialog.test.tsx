import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmationDialog } from "./alert-dialog";

describe("ConfirmationDialog", () => {
  it("describes the action and calls the confirm callback", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmationDialog
        open
        onOpenChange={() => undefined}
        title="Archive sample?"
        description="This preview action does not change records."
        confirmText="Confirm archive"
        destructive
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole("alertdialog", { name: "Archive sample?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm archive" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
