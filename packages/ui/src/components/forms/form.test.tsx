import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { z } from "zod";
import { describe, expect, it, vi } from "vitest";
import { TextField } from "./text-fields";
import { FormActions, FormProvider, FormRoot, useZodForm } from "./form";

const schema = z.object({ name: z.string().trim().min(2, "Enter at least 2 characters.") });

function ValidationForm({ onSubmit }: { onSubmit(value: z.output<typeof schema>): void }) {
  const methods = useZodForm(schema, { name: "" });
  return (
    <FormProvider methods={methods}>
      <FormRoot onSubmit={methods.handleSubmit(onSubmit)}>
        <TextField name="name" label="Full name" required />
        <FormActions submitLabel="Save sample" />
      </FormRoot>
    </FormProvider>
  );
}

describe("form validation", () => {
  it("shows a field validation message and does not submit invalid values", async () => {
    const onSubmit = vi.fn();
    render(<ValidationForm onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole("button", { name: "Save sample" }));
    expect(await screen.findByText("Enter at least 2 characters.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits valid values after validation", async () => {
    const onSubmit = vi.fn();
    render(<ValidationForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: "Avery Morgan" } });
    fireEvent.click(screen.getByRole("button", { name: "Save sample" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({ name: "Avery Morgan" });
  });
});
