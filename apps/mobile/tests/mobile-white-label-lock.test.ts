import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "../src/stores/auth.store";
import { performWorkspaceSwitch } from "../src/features/workspace/session-lifecycle";

const SUNRISE_SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OXFORD_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";

describe("White-label school-locked mobile app security", () => {
  beforeEach(() => {
    vi.stubEnv("EXPO_PUBLIC_SCHOOL_ID", SUNRISE_SCHOOL_ID);
    vi.stubEnv("EXPO_PUBLIC_SCHOOL_CODE", "SUNRISE");
    vi.stubEnv("EXPO_PUBLIC_SCHOOL_NAME", "Sunrise Public School");
    vi.stubEnv("EXPO_PUBLIC_PRIMARY_COLOR", "#DC2626");
    useAuthStore.getState().resetAll();
  });

  it("locks selectedSchool to the bundled school and refuses another school code", () => {
    const store = useAuthStore.getState();
    store.setSelectedSchool({
      schoolCode: "OXFORD",
      schoolName: "Oxford International School",
      logoUrl: null,
      supportedLoginMethods: ["email"],
    });
    expect(useAuthStore.getState().selectedSchool?.schoolCode).toBe("SUNRISE");
  });

  it("rejects switching workspace to a different school when school-locked", async () => {
    await expect(
      performWorkspaceSwitch({ schoolId: OXFORD_SCHOOL_ID }),
    ).rejects.toThrow(/school-locked/i);
  });

  it("clears sensitive session tokens while remaining bound to Sunrise on logout", () => {
    useAuthStore.getState().setAccessToken("secret-jwt-token");
    useAuthStore.getState().resetAll();
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().selectedSchool?.schoolCode).toBe("SUNRISE");
  });
});
