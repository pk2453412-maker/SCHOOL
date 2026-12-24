import "server-only";
import { generateBillingPdf } from "@arclivo/billing";
import { z } from "zod";

const snapshotSchema = z.object({
  company: z.object({ name: z.string().nullable(), address: z.string().nullable(), tax: z.string().nullable() }).passthrough().nullish(),
  customer: z.object({ name: z.string(), address: z.string().nullable(), tax: z.string().nullable() }).nullish(),
}).passthrough();

export function billingDocumentParties(snapshot: unknown, schoolName: string) {
  const { data } = snapshotSchema.safeParse(snapshot);
  return {
    supplierName: data?.company?.name || "Arclivo School Cloud", supplierAddress: data?.company?.address ?? undefined,
    supplierGstin: data?.company?.tax ?? undefined, customerName: data?.customer?.name || schoolName,
    customerAddress: data?.customer?.address ?? undefined, customerGstin: data?.customer?.tax ?? undefined,
  };
}

export function invoicePdfResponse(number: string, bytes: Buffer) {
  const filename = number.replace(/[^A-Za-z0-9_-]/g, "_") + ".pdf";
  return new Response(Uint8Array.from(bytes), { headers: {
    "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "Content-Disposition": 'attachment; filename="' + filename + '"',
  } });
}

export async function renderIssuedInvoice(invoice: {
  invoiceNumber: string; issueDate: Date; dueDate: Date | null; status: string; snapshot: unknown; currency: string;
  items: Array<{ description: string; quantity: number; unitMinor: string; lineMinor: string }>;
  subtotalMinor: string; discountMinor: string; taxMinor: string; totalMinor: string; paidMinor: string;
}, schoolName: string) {
  return generateBillingPdf({
    ...billingDocumentParties(invoice.snapshot, schoolName), documentKind: "INVOICE",
    documentNumber: invoice.invoiceNumber, issueDate: invoice.issueDate.toISOString().slice(0, 10),
    currency: invoice.currency, items: invoice.items, subtotalMinor: invoice.subtotalMinor, discountMinor: invoice.discountMinor,
    taxMinor: invoice.taxMinor, totalMinor: invoice.totalMinor, paidMinor: invoice.paidMinor,
    notes: [invoice.status === "VOID" ? "Voided invoice" : null, invoice.dueDate ? "Due " + invoice.dueDate.toISOString().slice(0, 10) : null]
      .filter(Boolean).join(" · ") || undefined,
  });
}
