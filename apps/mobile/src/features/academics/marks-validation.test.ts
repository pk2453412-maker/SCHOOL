import { describe, expect, it } from "vitest";
import { validateMarkInput } from "./marks-validation";

describe("validateMarkInput", () => {
  it("accepts bounded hundredth-precision marks", () => {
    expect(validateMarkInput("20.25", 100)).toEqual({ valid: true, value: 20.25 });
  });

  it("rejects non-numeric, negative, over-maximum and excessive precision inputs", () => {
    expect(validateMarkInput("abc", 100).valid).toBe(false);
    expect(validateMarkInput("-1", 100).valid).toBe(false);
    expect(validateMarkInput("101", 100).valid).toBe(false);
    expect(validateMarkInput("20.255", 100).valid).toBe(false);
  });
});
