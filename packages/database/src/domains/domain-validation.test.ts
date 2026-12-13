import { describe, expect, it, vi } from "vitest";
import { normalizeHostname, validateDomainRegistration } from "./domain-validation";

describe("domain registry validation", () => {
  it("normalizes case, trailing dots, and internationalized hostnames", () => {
    expect(normalizeHostname("School.Arclivo.ORG.")).toBe("school.arclivo.org");
    expect(normalizeHostname("école.arclivo.org")).toBe("xn--cole-9oa.arclivo.org");
  });

  it("rejects reserved hostnames, IP addresses, and malformed names", () => {
    expect(() => normalizeHostname("school.localhost")).toThrow(/reserved/);
    expect(() => normalizeHostname("single-label")).toThrow(/valid DNS hostname/);
    expect(() => normalizeHostname("127.0.0.1")).toThrow(/valid DNS hostname/);
    expect(() => normalizeHostname("bad..example.org")).toThrow(/valid DNS hostname/);
  });

  it("requires platform subdomains to be a single label under the configured host", () => {
    expect(
      validateDomainRegistration(
        { hostname: "sunrise.schools.arclivo.com", type: "PLATFORM_SUBDOMAIN" },
        "schools.arclivo.com",
      ).hostname,
    ).toBe("sunrise.schools.arclivo.com");
    expect(() =>
      validateDomainRegistration(
        { hostname: "nested.sunrise.schools.arclivo.com", type: "PLATFORM_SUBDOMAIN" },
        "schools.arclivo.com",
      ),
    ).toThrow(/exactly one/);
  });

  it("does not allow custom domains under the platform domain", () => {
    expect(() =>
      validateDomainRegistration(
        { hostname: "sunrise.schools.arclivo.com", type: "CUSTOM" },
        "schools.arclivo.com",
      ),
    ).toThrow(/cannot use the platform domain/);
  });

  it("does not allow callers to enable reserved platform domains in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      expect(() =>
        validateDomainRegistration(
          { hostname: "sunrise.schools.arclivo.test", type: "PLATFORM_SUBDOMAIN" },
          "schools.arclivo.test",
          { allowReservedPlatformDomain: true },
        ),
      ).toThrow(/reserved/);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
