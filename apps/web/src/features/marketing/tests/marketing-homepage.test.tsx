import { createElement } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { websiteTemplateRegistry } from "@arclivo/website-builder";
import { campusBuildings } from "../content/campus-data";
import {
  curatedWebsiteTemplates,
  totalPublishedWebsiteTemplatesCount,
} from "../content/website-studio-data";
import { marketingCapabilityRegistry, marketingTopNavigation, platformMegaMenuGroups } from "../config/marketing-config";
import { ConnectedCampusHomePage } from "../homepage/ConnectedCampusHomePage";
import { MarketingHeader } from "../navigation/MarketingHeader";
import { MarketingFooter } from "../navigation/MarketingFooter";

afterEach(() => {
  cleanup();
});

describe("Arclivo Connected Campus Marketing Homepage", () => {
  it("renders all 14 enterprise homepage structural regions without fabrication", () => {
    render(
      createElement(
        "div",
        null,
        createElement(MarketingHeader),
        createElement(ConnectedCampusHomePage),
        createElement(MarketingFooter),
      ),
    );

    expect(
      screen.getByRole("heading", { level: 1, name: /Schools are more than classrooms/i }),
    ).toBeTruthy();

    expect(screen.getByRole("heading", { name: /Manage\.\s+Educate\.\s+Connect\./i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /How one school day runs/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Every school department feeds one quiet backbone/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Inspect how clarity carries across every daily module/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /A school website worthy of the education inside/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Your school’s name on every home screen/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /One institution, five purpose-built daily seats/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Quiet background precision across every campus event/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Engineered so school boundaries hold under pressure/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Four calm stages from configuration to live school operations/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Practical answers for leadership teams/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Ready to run one connected campus/i })).toBeTruthy();
    expect(screen.getByRole("contentinfo")).toBeTruthy();
  });

  it("supports keyboard-accessible interactive campus building selection across all 7 wings", () => {
    render(createElement(ConnectedCampusHomePage));

    expect(campusBuildings.length).toBeGreaterThanOrEqual(7);
    const wingSelector = screen.getByRole("group", { name: /Campus wing selector/i });
    const financeButton = within(wingSelector).getByRole("button", { name: /03\s*Finance Office/i });
    fireEvent.click(financeButton);

    expect(
      screen.getByText(/Precision fee ledgers, receipts, and salary slips balanced in integer minor units/i),
    ).toBeTruthy();

    const appTowerButton = within(wingSelector).getByRole("button", { name: /06\s*Connected App Tower/i });
    fireEvent.click(appTowerButton);
    expect(screen.getAllByText(/Architecture Preview/i).length).toBeGreaterThan(0);
  });

  it("opens, navigates, and dismisses the desktop Platform mega menu with Escape and outside clicks", () => {
    render(createElement(MarketingHeader));

    const platformBtn = screen.getByRole("button", { name: /Platform/i });
    expect(platformBtn.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(platformBtn);
    expect(platformBtn.getAttribute("aria-expanded")).toBe("true");
    const megaRegion = screen.getByRole("region", { name: /Platform capabilities directory/i });
    for (const group of platformMegaMenuGroups) {
      expect(within(megaRegion).getByText(group.category)).toBeTruthy();
    }

    fireEvent.keyDown(window, { key: "Escape" });
    expect(platformBtn.getAttribute("aria-expanded")).toBe("false");

    const mobileTrigger = screen.getByRole("button", { name: /Open navigation menu/i });
    fireEvent.click(mobileTrigger);
    expect(screen.getByRole("dialog", { name: /Mobile marketing navigation/i })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /Mobile marketing navigation/i })).toBeNull();

    fireEvent.click(platformBtn);
    expect(screen.getByRole("region", { name: /Platform capabilities directory/i })).toBeTruthy();
    fireEvent.mouseDown(document.body);
    expect(platformBtn.getAttribute("aria-expanded")).toBe("false");
  });

  it("switches school-day chapters, product workspaces, mobile brands, roles, automation flows, and FAQ disclosures", () => {
    render(createElement(ConnectedCampusHomePage));

    fireEvent.click(screen.getByRole("tab", { name: /01:30 PM/i }));
    expect(screen.getByText(/Term II Tuition Invoice/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /FIN-04\s*Fees/i }));
    expect(screen.getAllByText(/Double-Entry/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Green Valley School/i }));
    expect(screen.getByText(/Package ID:\s*com\.arclivolabs\.school\.greenvalley/i)).toBeTruthy();
    expect(screen.queryByText(/Google Play/i)).toBeNull();
    expect(screen.queryByText(/Download IPA/i)).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: /02\s*Teachers/i }));
    expect(screen.getByText(/Marks entry guarded automatically/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Structured Term Fee & Receipt Flow/i }));
    expect(screen.getByText(/Official Receipt PDF/i)).toBeTruthy();

    const privacyQuestionBtn = screen.getByRole("button", {
      name: /Who controls institutional student, family, and financial data/i,
    });
    expect(privacyQuestionBtn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(privacyQuestionBtn);
    expect(privacyQuestionBtn.getAttribute("aria-expanded")).toBe("true");
  });

  it("verifies website showcase templates match the real @arclivo/website-builder registry and capability statuses remain accurate", () => {
    const registryKeys = new Set(websiteTemplateRegistry.map((tpl) => tpl.key));
    expect(websiteTemplateRegistry.length).toBe(totalPublishedWebsiteTemplatesCount);

    for (const curated of curatedWebsiteTemplates) {
      expect(registryKeys.has(curated.templateKey)).toBe(true);
    }

    expect(marketingCapabilityRegistry.mobileWhiteLabel.status).toBe("PREVIEW");
    expect(marketingCapabilityRegistry.dedicatedProductPages.status).toBe("AVAILABLE");
    expect(marketingTopNavigation.every((item) => item.href.startsWith("/"))).toBe(true);
  });
});
