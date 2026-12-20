import { describe, expect, it } from "vitest";
import { resolveEffectiveLanguage } from "@/localization/i18n";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { THREE_DEMO_SCHOOLS } from "@/features/demo/three-school-fixtures";
import { formatPortalCurrency, translatePortalText } from "@arclivo/portal-core";

describe("multi-school mobile journeys (Sunrise, Green Valley, National Demo)", () => {
  it("loads distinct branding, default languages, and enabled modules using one shared mobile client", () => {
    const sunrise = THREE_DEMO_SCHOOLS.SUNRISE.bootstrap;
    const gva = THREE_DEMO_SCHOOLS.GVA.bootstrap;
    const nds = THREE_DEMO_SCHOOLS.NDS.bootstrap;

    expect(sunrise.school.code).toBe("SUNRISE");
    expect(sunrise.school.accentColorHex).toBe("#4F46E5");
    expect(resolveEffectiveLanguage(null, sunrise.school.defaultLanguage)).toBe("en");

    expect(gva.school.code).toBe("GVA");
    expect(gva.school.accentColorHex).toBe("#0F766E");
    expect(resolveEffectiveLanguage(null, gva.school.defaultLanguage)).toBe("hi");
    expect(translatePortalText("hi", "Fees")).toBe("शुल्क");
    expect(formatPortalCurrency(5400, gva.school.currency, "hi")).toContain("5,400");

    expect(nds.school.code).toBe("NDS");
    expect(nds.capabilities.mobilePolicy.biometricLockAllowed).toBe(false);
    expect(nds.capabilities.mobilePolicy.lowBandwidthDefault).toBe(true);
    expect(nds.workspaces.operationalRoles.librarian).toBe(true);
    expect(nds.workspaces.operationalRoles.hostel).toBe(false);
  });

  it("maps every role workspace route across schools accurately", () => {
    expect(homeRouteForRole("STUDENT")).toBe("/(student)");
    expect(homeRouteForRole("PARENT")).toBe("/(parent)");
    expect(homeRouteForRole("TEACHER")).toBe("/(teacher)");
    expect(homeRouteForRole("EMPLOYEE")).toBe("/(employee)");
    expect(homeRouteForRole("ADMIN")).toBe("/(admin)");
    expect(homeRouteForRole(null)).toBe("/(workspace)/select");
    expect(homeRouteForRole("EMPLOYEE", THREE_DEMO_SCHOOLS.NDS.bootstrap)).toBe("/(librarian)");
  });

  it("provides complete Hindi school-selection copy", () => {
    expect(translatePortalText("hi", "Enter school code")).toBe("विद्यालय कोड दर्ज करें");
    expect(translatePortalText("hi", "Continue with School Code")).toBe(
      "विद्यालय कोड से आगे बढ़ें",
    );
    expect(translatePortalText("hi", "Retry verification")).toBe("सत्यापन फिर से करें");
    expect(translatePortalText("hi", "Proceed to Sign In")).toBe(
      "साइन इन करने के लिए आगे बढ़ें",
    );
  });
});
