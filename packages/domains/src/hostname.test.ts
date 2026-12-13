import { describe, expect, it } from "vitest";
import { assertNotReservedPlatformHostname, normalizeHostname } from "./hostname";
import { createOwnershipChallenge, verifyOwnershipChallengeToken } from "./challenge";
import { isPublicRoutableAddress } from "./dns";
import { classifyPlatformHostname, resolveDomainRouting } from "./routing";
import { generateSafeNginxDomainConfig } from "./nginx";
import { checkDomainCapacity } from "./entitlements";

describe("domain hostname normalization", () => {
  it("normalizes IDNA names and rejects unsafe input", () => {
    expect(normalizeHostname(" Example.COM. ")).toBe("example.com");
    expect(normalizeHostname("bücher.example")).toBe("xn--bcher-kva.example");
    for (const value of ["https://example.com", "example.com/path", "127.0.0.1", "example.com:443", "*.example.com"]) {
      expect(() => normalizeHostname(value)).toThrow();
    }
  });

  it("protects platform domains and reserved labels", () => {
    expect(() => assertNotReservedPlatformHostname("admin.school.arclivolabs.com", ["school.arclivolabs.com"])).toThrow();
    expect(() => assertNotReservedPlatformHostname("school.school.arclivolabs.com", ["school.arclivolabs.com"])).toThrow();
  });
});

describe("ownership challenges", () => {
  it("creates a random hashed challenge and verifies exact token", () => {
    const challenge = createOwnershipChallenge("example.com", 1440);
    expect(challenge.recordName).toBe("_arclivo-verify.example.com");
    expect(verifyOwnershipChallengeToken(challenge.recordValue, challenge.tokenHash)).toBe(true);
    expect(verifyOwnershipChallengeToken("arclivo-verification=wrong", challenge.tokenHash)).toBe(false);
  });
});

describe("routing and infrastructure guards", () => {
  it("rejects private, loopback, link-local, and metadata addresses", () => {
    for (const address of ["127.0.0.1", "10.0.0.1", "192.168.1.1", "169.254.169.254", "172.16.0.1", "::1", "fe80::1"]) {
      expect(isPublicRoutableAddress(address)).toBe(false);
    }
    expect(isPublicRoutableAddress("203.0.113.10")).toBe(true);
  });

  describe("domain subscription capacity", () => {
    it("accounts for active and pending mappings and fails at the limit", () => {
      expect(checkDomainCapacity({
        limit: { kind: "LIMITED", value: 3n },
        activeCount: 1n,
        pendingCount: 1n,
        requested: 1n,
      })).toEqual({ allowed: true, remaining: 0n });
      expect(checkDomainCapacity({
        limit: { kind: "LIMITED", value: 3n },
        activeCount: 2n,
        pendingCount: 1n,
        requested: 1n,
      })).toEqual({ allowed: false, available: 0n, reason: "LIMIT_REACHED" });
    });
  });

  it("classifies platform hosts and rejects inactive mappings", () => {
    const config = {
      marketingDomain: "school.arclivolabs.com",
      adminDomain: "admin.school.arclivolabs.com",
      portalDomain: "portal.school.arclivolabs.com",
      apiDomain: "api.school.arclivolabs.com",
    };
    expect(classifyPlatformHostname("admin.school.arclivolabs.com", config)).toBe("PLATFORM_ADMIN");
    expect(resolveDomainRouting("disabled.example.org", {
      hostname: "disabled.example.org",
      schoolId: "550e8400-e29b-41d4-a716-446655440000",
      schoolSlug: "disabled",
      lifecycleStatus: "DISABLED",
      routingStatus: "ACTIVE",
      isPrimary: true,
      redirectToPrimary: false,
    }).category).toBe("UNKNOWN_HOST");
  });

  it("generates only a fixed safe Nginx virtual host", () => {
    const config = generateSafeNginxDomainConfig({
      hostname: "www.example.org",
      upstream: "arclivo_web:3000",
      acmeChallengeEnabled: true,
      redirectToHttps: true,
    });
    expect(config).toContain("server_name www.example.org");
    expect(config).toContain("/.well-known/acme-challenge/");
    expect(() => generateSafeNginxDomainConfig({
      hostname: "example.org",
      upstream: "arclivo_web; return 200",
      acmeChallengeEnabled: false,
      redirectToHttps: false,
    })).toThrow();
  });
});
