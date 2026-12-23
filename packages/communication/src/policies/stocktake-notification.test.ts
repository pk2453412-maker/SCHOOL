import { describe, expect, it } from "vitest";
import { assertErpEventSafeToNotify } from "./index";
import { BUILT_IN_COMMUNICATION_TEMPLATES, renderSafeTemplate } from "../templates";

describe("inventory stocktake approval notification", () => {
  it("allows the in-app stocktake event and renders its reference", () => {
    expect(() =>
      assertErpEventSafeToNotify({ eventType: "inventory.stocktake.approved" }),
    ).not.toThrow();
    const template = BUILT_IN_COMMUNICATION_TEMPLATES.find(
      (item) => item.code === "inventory.stocktake_approved.en",
    );
    expect(template).toBeDefined();
    expect(
      renderSafeTemplate({
        templateText: template!.bodyText,
        variables: { stocktake_reference: "ST-2026-004" },
        allowedVariables: template!.variables,
      }),
    ).toEqual({
      rendered:
        "Your inventory stocktake ST-2026-004 has been approved. Open the inventory workspace to review the posted count.",
      missingVariables: [],
    });
  });
});
