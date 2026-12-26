import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { RequestQuotePage } from "../sales-conversion/RequestQuotePage";
import { RequestCallbackPage } from "../sales-conversion/RequestCallbackPage";
import { ContactSalesPage } from "../sales-conversion/ContactSalesPage";
import { PricingConfiguratorPage } from "../pricing/PricingConfiguratorPage";
import { GuidedProductDemoPage } from "../demonstrations/GuidedProductDemoPage";
import { PartnersMarketingPage } from "../partners/PartnersMarketingPage";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("students=800&branches=3&modules=lms,website-builder"),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe("Public pricing, enquiries and company pages", () => {
  it("keeps the quote linked to the selected school size and modules", () => {
    render(
      <PricingConfiguratorPage
        catalog={{ approvedCatalogAvailable: false, notice: "By quote", plans: [] }}
      />,
    );
    fireEvent.change(screen.getByRole("slider", { name: /Estimated Students/ }), {
      target: { value: "800" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Learning Management/ }));
    const link = screen.getAllByRole("link", { name: /request a quote/i })[0] as HTMLAnchorElement;
    const params = new URL(link.href).searchParams;
    expect(params.get("students")).toBe("800");
    expect(params.get("modules")?.split(",")).toContain("lms");
  });
  it("prepares the school and modules, validates contact details and shows the final review", () => {
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    render(<RequestQuotePage />);
    const fill = (id: string, value: string) =>
      fireEvent.change(document.getElementById(id)!, { target: { value } });
    const next = () => fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    expect((document.getElementById("q-stu") as HTMLInputElement).value).toBe("800");
    next();
    expect(screen.getByRole("alert").textContent).toContain("city");
    fill("q-school", "Example School");
    fill("q-city", "Pune");
    fill("q-state", "Maharashtra");
    next();
    expect(screen.getByRole("button", { name: /Timetables/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(
      screen.getByRole("button", { name: /Fees Collection/ }).getAttribute("aria-pressed"),
    ).toBe("false");
    next();
    next();
    expect(screen.getByRole("alert").textContent).toContain("contact");
    fill("q-cname", "Sample User");
    fill("q-email", "demo@example.org");
    fill("q-phone", "9999999999");
    next();
    expect(screen.getByText(/800 students/)).toBeTruthy();
    expect(screen.getByText(/Timetables/)).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });
  it("validates callbacks before making any requests", () => {
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    render(<RequestCallbackPage />);
    fireEvent.click(screen.getByRole("button", { name: /Request a Call/i }));
    expect(screen.getByRole("alert").textContent).toContain("full name");
    expect(send).not.toHaveBeenCalled();
  });
  it("respects the company enquiry link and keeps support separate", () => {
    render(<ContactSalesPage category="general-company" />);
    expect(screen.getByRole("heading", { name: "Company & Partnerships" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Existing Customer Support/ }));
    expect(
      screen.getByRole("link", { name: /Sign In to Support Portal/ }).getAttribute("href"),
    ).toBe("/login");
  });
  it("keeps the chosen demo in the booking link", () => {
    render(<GuidedProductDemoPage />);
    fireEvent.click(screen.getByRole("tab", { name: /05 Website/ }));
    expect(
      screen.getByRole("link", { name: /^Book a guided demo$/i }).getAttribute("href"),
    ).toContain("interest=website-builder");
  });
  it("links to the existing partner entry points", () => {
    const { container } = render(<PartnersMarketingPage />);
    for (const path of ["/partner/apply", "/partner/login", "/partner/application-status"])
      expect(container.querySelector('a[href="' + path + '"]')).toBeTruthy();
  });
});
