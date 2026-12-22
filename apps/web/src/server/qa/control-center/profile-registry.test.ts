import { describe, expect, it } from "vitest";
import {
  getQaExecutionProfile,
  listQaExecutionProfiles,
  qaProfileRequestSchema,
} from "./profile-registry";

describe("approved QA profiles", () => {
  it("exposes only fixed configs and reports counts as unknown until runtime discovery", () => {
    const profiles = listQaExecutionProfiles();
    expect(profiles.length).toBeGreaterThan(0);
    expect(profiles.every((profile) => profile.requiresIsolatedEnvironment)).toBe(true);
    expect(profiles.every((profile) => profile.knownTestCount === null)).toBe(true);
    expect(
      profiles.every(
        (profile) => !profile.configPath.startsWith("/") && !profile.configPath.includes(".."),
      ),
    ).toBe(true);
  });

  it("accepts the fixed Librarian profile and refuses config overrides", () => {
    const request = {
      profileId: "librarian",
      idempotencyKey: "00000000-0000-4000-8000-000000000001",
    };
    expect(qaProfileRequestSchema.parse(request)).toEqual(request);
    expect(getQaExecutionProfile(request.profileId)).toMatchObject({
      configPath: "vitest.librarian.config.ts",
      requiresIsolatedEnvironment: true,
    });
    expect(() => qaProfileRequestSchema.parse({ ...request, configPath: "other.ts" })).toThrow();
  });

  it("rejects unregistered profiles and caller supplied commands or paths", () => {
    expect(getQaExecutionProfile("../../.env")).toBeNull();
    expect(() =>
      qaProfileRequestSchema.parse({
        profileId: "../../.env",
        idempotencyKey: "00000000-0000-4000-8000-000000000001",
      }),
    ).toThrow();
    expect(() =>
      qaProfileRequestSchema.parse({
        profileId: "visual-primitives",
        idempotencyKey: "00000000-0000-4000-8000-000000000001",
        command: "rm -rf",
      }),
    ).toThrow();
  });
});
