import { describe, expect, it } from "vitest";
import { assertTicketTransition, canTransitionTicket } from "./tickets";
import { calculateSlaDeadline, calculateBusinessSlaDeadline, evaluateSla } from "./sla";
import { sanitizeSupportText } from "./sanitization";
import { ticketCreateInputSchema, ticketFeedbackSchema } from "./validations";
import { hasValidSupportAttachmentSignature, isAllowedSupportAttachmentMimeType } from "./attachments";

describe("support ticket lifecycle", () => {
  it("allows explicit transitions and rejects arbitrary closure jumps", () => {
    expect(canTransitionTicket("NEW","OPEN")).toBe(true);
    expect(canTransitionTicket("NEW","CLOSED")).toBe(false);
    expect(() => assertTicketTransition("CLOSED","NEW")).toThrow();
  });

  it("validates ticket and feedback inputs", () => {
    expect(ticketCreateInputSchema.parse({
      categoryId:"550e8400-e29b-41d4-a716-446655440000",
      subject:"Cannot sign in",
      description:"The login page rejects valid credentials.",
      idempotencyKey:"support-ticket-0001",
    }).priority).toBe("MEDIUM");
    expect(ticketFeedbackSchema.safeParse({ rating:6,resolved:true }).success).toBe(false);
  });
});

describe("support SLA and content", () => {
  it("calculates deadlines and identifies breaches deterministically", () => {
    const start = new Date("2026-01-01T10:00:00.000Z");
    expect(calculateSlaDeadline(start,30)).toEqual(new Date("2026-01-01T10:30:00.000Z"));
    expect(evaluateSla(new Date("2026-01-01T10:30:00.000Z"), new Date("2026-01-01T10:31:00.000Z"), null)).toBe("BREACHED");
  });

  it("skips weekends in business-hours deadline calculation", () => {
    const friday = new Date("2026-01-02T10:00:00.000Z");
    expect(calculateBusinessSlaDeadline(friday, 480, { timezone: "UTC" }).getUTCDay()).toBe(5);
  });

  it("removes executable markup and scripts", () => {
    expect(sanitizeSupportText("<p>Hello</p><script>alert(1)</script><a href=\"javascript:bad\">link</a>")).toBe("Hello link");
  });

  it("accepts only approved attachment signatures", () => {
    expect(isAllowedSupportAttachmentMimeType("application/pdf")).toBe(true);
    expect(isAllowedSupportAttachmentMimeType("application/x-msdownload")).toBe(false);
    expect(hasValidSupportAttachmentSignature("application/pdf", new TextEncoder().encode("%PDF-1.7"))).toBe(true);
    expect(hasValidSupportAttachmentSignature("application/pdf", new TextEncoder().encode("<html>bad"))).toBe(false);
  });
});
