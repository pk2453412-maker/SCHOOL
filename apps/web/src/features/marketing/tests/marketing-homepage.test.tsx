import { createElement } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { websiteTemplateRegistry } from "@arclivo/website-builder";
import {
  marketingCapabilityRegistry,
  marketingCompanyLinks,
  marketingResourceLinks,
  marketingSolutionLinks,
  marketingTopNavigation,
  productsMegaMenuGroups,
} from "../config/marketing-config";
import {
  curatedWebsiteTemplates,
  totalPublishedWebsiteTemplatesCount,
} from "../content/website-studio-data";
import { ConnectedCampusHomePage } from "../homepage/ConnectedCampusHomePage";
import { MarketingHeader } from "../navigation/MarketingHeader";
import { MarketingFooter } from "../navigation/MarketingFooter";

afterEach(() => {
  cleanup();
});

describe("Arclivo School Cloud — Public homepage", () => {
  it("renders the public navigation, school stories, pricing and footer", () => {
    render(
      createElement(
        "div",
        null,
        createElement(MarketingHeader),
        createElement(ConnectedCampusHomePage),
        createElement(MarketingFooter),
      ),
    );

    // Section 01: Header navigation links
    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Products$/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Solutions$/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Resources$/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /^Pricing$/i }).getAttribute("href")).toBe("/pricing");
    expect(screen.getByRole("button", { name: /^Company$/i })).toBeTruthy();

    // Section 02: Signature Hero
    expect(
      screen.getByRole("heading", { level: 1, name: /Your school day,\s*in one place\./i }),
    ).toBeTruthy();

    for (const name of [
      /What’s on your desk today/i,
      /From the bus stop to the kitchen table/i,
      /One system for the whole school/i,
      /Lessons and exams/i,
      /Fees and payroll/i,
      /Every stop on the way to school/i,
      /See how each branch is doing/i,
      /School updates, straight to families/i,
      /A first visit before the school gate/i,
      /One school or several branches/i,
      /Control who sees each record/i,
      /A start date that fits your term/i,
      /What would it cost for your school/i,
      /Before you get started/i,
      /Show us how your school runs/i,
    ])
      expect(screen.getByRole("heading", { level: 2, name })).toBeTruthy();

    // Section 18: Enterprise Footer
    const footer = screen.getByRole("contentinfo");
    expect(footer).toBeTruthy();
    expect(
      within(footer)
        .getByRole("link", { name: /Privacy Policy/i })
        .getAttribute("href"),
    ).toBe("/privacy");
    expect(
      within(footer)
        .getByRole("link", { name: /Terms & Conditions/i })
        .getAttribute("href"),
    ).toBe("/terms");
    expect(
      within(footer)
        .getByRole("link", { name: /Refund Policy/i })
        .getAttribute("href"),
    ).toBe("/refund-policy");

    // Zero fake certifications or store downloads
    expect(screen.queryByText(/SOC 2 Type II/i)).toBeNull();
    expect(screen.queryByText(/ISO 27001/i)).toBeNull();
    expect(screen.queryByText(/Google Play/i)).toBeNull();
    expect(screen.queryByText(/App Store/i)).toBeNull();
  });

  it("opens, navigates, and closes mega menus via keyboard Escape, outside click, and mobile drawer", () => {
    render(createElement(MarketingHeader));

    const productsBtn = screen.getByRole("button", { name: /^Products$/i });
    expect(productsBtn.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(productsBtn);
    expect(productsBtn.getAttribute("aria-expanded")).toBe("true");
    const megaRegion = screen.getByRole("region", { name: /Products capabilities directory/i });
    for (const group of productsMegaMenuGroups) {
      expect(within(megaRegion).getByText(new RegExp(group.category, "i"))).toBeTruthy();
    }
    expect(within(megaRegion).getByRole("link", { name: /School ERP/i })).toBeTruthy();
    expect(within(megaRegion).getByRole("link", { name: /Transport/i })).toBeTruthy();
    expect(within(megaRegion).getByRole("link", { name: /All Features/i })).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(productsBtn.getAttribute("aria-expanded")).toBe("false");

    // Solutions mega menu
    const solutionsBtn = screen.getByRole("button", { name: /^Solutions$/i });
    fireEvent.click(solutionsBtn);
    const solutionsRegion = screen.getByRole("region", { name: /School solutions directory/i });
    expect(within(solutionsRegion).getByText(/School Owners/i)).toBeTruthy();
    expect(within(solutionsRegion).getByText(/Multi-Branch Schools/i)).toBeTruthy();

    fireEvent.mouseDown(document.body);
    expect(solutionsBtn.getAttribute("aria-expanded")).toBe("false");

    // Mobile menu open & Escape close
    const mobileTrigger = screen.getByRole("button", { name: /Open navigation menu/i });
    fireEvent.click(mobileTrigger);
    expect(screen.getByRole("dialog", { name: /Mobile marketing navigation/i })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /Mobile marketing navigation/i })).toBeNull();
  });

  it("cycles through school photos and keeps each shortcut connected to a section", () => {
    render(createElement(ConnectedCampusHomePage));
    const hero = within(document.getElementById("hero")!);
    expect(hero.getByText("Morning arrival")).toBeTruthy();
    fireEvent.click(hero.getByRole("button", { name: "Previous school moment" }));
    expect(hero.getByText("Family updates")).toBeTruthy();
    fireEvent.click(hero.getByRole("button", { name: "Next school moment" }));
    expect(hero.getByText("Morning arrival")).toBeTruthy();
    expect(hero.getByRole("link", { name: "Take a tour" }).getAttribute("href")).toBe("/tour");
    const shortcuts = within(
      screen.getByRole("navigation", { name: "Explore school software" }),
    ).getAllByRole("link");
    expect(shortcuts).toHaveLength(5);
    for (const item of shortcuts)
      expect(document.querySelector(item.getAttribute("href")!)).toBeTruthy();
    const roles = within(screen.getByRole("tablist", { name: "Choose a workspace" }));
    fireEvent.keyDown(roles.getByRole("tab", { name: "Principal" }), { key: "ArrowRight" });
    expect(roles.getByRole("tab", { name: "Teacher" }).getAttribute("aria-selected")).toBe("true");
  });

  it("supports interactive product previews, school day timeline, ERP explorer, transport stops, roles, mobile brands, templates, and FAQ", () => {
    render(createElement(ConnectedCampusHomePage));

    // Section 03: Product Preview switch
    fireEvent.click(screen.getByRole("tab", { name: /^Teacher$/i }));
    expect(screen.getByText(/Mark attendance, post homework, and enter marks/i)).toBeTruthy();

    // Section 04: A Day at School timeline switch
    fireEvent.click(screen.getByRole("tab", { name: /11:30 AM\s*Fee Collection/i }));
    expect(screen.getByText(/Counter receipts and online fee payments reconcile/i)).toBeTruthy();

    // Section 05: ERP Overview 8 categories
    fireEvent.click(screen.getByRole("tab", { name: /03\s*Finance/i }));
    expect(screen.getByRole("heading", { name: /Double-Entry Accounting/i })).toBeTruthy();

    // Section 08: Transport stop interaction
    fireEvent.click(screen.getByRole("button", { name: /03\.\s*Civil Lines Crossing/i }));
    expect(screen.getByText(/District Library Corner/i)).toBeTruthy();

    // Section 09: Role solutions
    fireEvent.click(screen.getByRole("tab", { name: /04\s*Teachers/i }));
    expect(
      screen.getByText(/Spend less time on registers and more time with your students/i),
    ).toBeTruthy();

    // Section 10: Mobile experience brand + workflow switch
    fireEvent.click(screen.getByRole("button", { name: /Green Valley School/i }));
    expect(screen.getByText(/Package ID:\s*com\.arclivolabs\.school\.greenvalley/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Fee Information/i }));
    expect(screen.getByText(/Term Fee & Receipts/i)).toBeTruthy();

    // Section 11: Website Showcase switch
    fireEvent.click(screen.getByRole("tab", { name: /CBSE Academic Flagship/i }));
    expect(screen.getByText(/Vidya Mandir Senior Secondary/i)).toBeTruthy();

    // Section 16: FAQ accordion toggle
    const securityBtn = screen.getByRole("button", {
      name: /How is student, parent, and financial data kept private/i,
    });
    expect(securityBtn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(securityBtn);
    expect(securityBtn.getAttribute("aria-expanded")).toBe("true");
  });

  it("displays approved plans cleanly in Section 15 only when published catalog is supplied", () => {
    render(
      createElement(ConnectedCampusHomePage, {
        pricingCatalog: {
          approvedCatalogAvailable: true,
          notice: "Published commercial tariffs active.",
          plans: [
            {
              planId: "plan-homeroom",
              code: "STANDARD_CAMPUS",
              name: "Standard School Plan",
              description: "Published school plan.",
              isRecommended: true,
              pricing: { model: "FIXED", currency: "INR", prices: { MONTHLY: "950000" } },
              billingCycles: ["MONTHLY"],
              trialDays: 0,
              features: ["School ERP", "Attendance"],
              limits: {},
              supportLevel: "STANDARD",
            },
          ],
        },
      }),
    );

    expect(screen.getByRole("heading", { name: /Standard School Plan/i })).toBeTruthy();
    expect(screen.getByText(/₹9,500 \/ month/i)).toBeTruthy();
  });

  it("verifies website showcase templates match @arclivo/website-builder and navigation destinations are grounded", () => {
    const registryKeys = new Set(websiteTemplateRegistry.map((tpl) => tpl.key));
    expect(websiteTemplateRegistry.length).toBe(totalPublishedWebsiteTemplatesCount);

    for (const curated of curatedWebsiteTemplates) {
      expect(registryKeys.has(curated.templateKey)).toBe(true);
    }

    expect(marketingCapabilityRegistry.mobileWhiteLabel.status).toBe("PREVIEW");
    expect(marketingTopNavigation.every((item) => item.href.startsWith("/"))).toBe(true);
    expect(marketingSolutionLinks.every((item) => item.href.startsWith("/"))).toBe(true);
    expect(marketingResourceLinks.every((item) => item.href.startsWith("/"))).toBe(true);
    expect(marketingCompanyLinks.every((item) => item.href.startsWith("/"))).toBe(true);
  });
});
