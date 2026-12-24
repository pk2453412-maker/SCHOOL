import { describe, expect, it } from "vitest";
import { leadCreateSchema } from "./marketing-schemas";

describe("Sales Partner quick lead entry", () => {
  it("accepts a school name, phone and city without inventing contact details", () => {
    const lead = leadCreateSchema.parse({
      schoolName: "Riverbend School",
      phone: "+91 98765 43210",
      city: "Pune",
    });

    expect(lead).toMatchObject({
      schoolName: "Riverbend School",
      phone: "+91 98765 43210",
      city: "Pune",
      contactName: "",
      email: "",
      contactRole: "",
      stateProvince: "",
    });
  });

  it("rejects contact numbers with fewer than seven digits", () => {
    expect(() => leadCreateSchema.parse({ schoolName: "Riverbend School", phone: "call-me", city: "Pune" })).toThrow();
  });
});
