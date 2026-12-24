import { describe, expect, it } from "vitest";
import {
  salesPartnerSupportAdminReplySchema,
  salesPartnerSupportCreateSchema,
  salesPartnerSupportMessageSchema,
} from "./sales-partner-support.service";

describe("Sales Partner support input schemas", () => {
  it("accepts a bounded ticket and normalizes its subject", () => {
    expect(salesPartnerSupportCreateSchema.parse({
      category: "TECHNICAL", subject: "  Login problem  ", message: "The partner portal returns an error after sign in.",
    }).subject).toBe("Login problem");
  });

  it("rejects unsupported categories and short ticket descriptions", () => {
    expect(salesPartnerSupportCreateSchema.safeParse({ category: "BANK", subject: "Help me", message: "Short" }).success).toBe(false);
  });

  it("allows a partner to reopen a resolved ticket with a reply", () => {
    expect(salesPartnerSupportMessageSchema.parse({ message: "I still need help with this issue.", action: "REOPEN" }).action).toBe("REOPEN");
  });

  it("limits Admin replies to supported statuses", () => {
    expect(salesPartnerSupportAdminReplySchema.safeParse({ message: "This is being investigated.", status: "ACTIVE" }).success).toBe(false);
  });
});
