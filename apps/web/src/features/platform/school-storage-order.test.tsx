import "@testing-library/jest-dom/vitest";
import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SchoolStorageOrder } from "./school-storage-order";
import { storageQuote, type StorageOffer } from "./storage-quote";

const pack: StorageOffer = {
  code: "SPACE",
  name: "Extra",
  currency: "INR",
  price: "50000",
  gib: 5,
  cycle: "MONTHLY",
  tax: { code: "GST", mode: "EXCLUSIVE", basisPoints: 1800 },
};

afterEach(() => vi.unstubAllGlobals());

it("quotes the pack using the configured tax mode and rejects invalid quantities", () => {
  expect(storageQuote(pack, 2)?.totalMinor).toBe(118000n);
  expect(storageQuote({ ...pack, tax: { ...pack.tax!, mode: "INCLUSIVE" } }, 2)?.totalMinor).toBe(
    100000n,
  );
  for (const quantity of [0, -1, 1.5, 1001]) expect(storageQuote(pack, quantity)).toBeNull();
  expect(storageQuote({ ...pack, price: "9223372036854775807" }, 2)).toBeNull();
});

it("confirms the taxed total and reuses the order key after a network failure", async () => {
  const fetchOrder = vi
    .fn()
    .mockRejectedValueOnce(new Error("Retry order"))
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: { id: "issued", status: "ISSUED" } }),
    });
  vi.stubGlobal("fetch", fetchOrder);
  render(<SchoolStorageOrder offers={[pack]} subscriptionId="active" />);
  fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "2" } });
  expect(screen.getByText(/10 GiB for 1 month/)).toHaveTextContent("INR 1,180.00");
  const submit = screen.getByRole("button", { name: /create invoice/i });
  fireEvent.click(submit);
  expect(await screen.findByRole("alert")).toHaveTextContent("Retry order");
  fireEvent.click(submit);
  expect(await screen.findByText("Review invoice PDF")).toHaveAttribute(
    "href",
    "/api/v1/school/billing/invoices/issued/pdf",
  );
  const first = JSON.parse(fetchOrder.mock.calls[0]![1].body);
  expect(first).toMatchObject({
    code: "SPACE",
    quantity: 2,
    expectedTotalMinor: "118000",
    confirm: true,
    requestId: expect.any(String),
  });
  expect(JSON.parse(fetchOrder.mock.calls[1]![1].body)).toEqual(first);
});
