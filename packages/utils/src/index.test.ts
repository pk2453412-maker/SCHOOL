import { describe, expect, it } from "vitest";
import { normalizeHostname } from "./index";

describe("normalizeHostname", () => {
  it("normalizes case, trailing dots, and internationalized hostnames", () => {
    expect(normalizeHostname(" SCHOOL.Example.COM. ")).toBe("school.example.com");
    expect(normalizeHostname("münich.example")).toBe("xn--mnich-kva.example");
  });

  it("rejects URL syntax and invalid DNS labels", () => {
    expect(() => normalizeHostname("https://school.example")).toThrow(/scheme/);
    expect(() => normalizeHostname("school.example:443")).toThrow(/scheme/);
    expect(() => normalizeHostname("bad_label.example")).toThrow(/invalid/);
    expect(() => normalizeHostname("")).toThrow(/Hostname/);
  });
});
