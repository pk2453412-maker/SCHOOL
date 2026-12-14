import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { websiteTemplateRegistry } from "@arclivo/website-builder";
import { listPublicWebsiteTemplates, getPublicTemplateStudioPayload } from "@/server/marketing/public-templates.service";
import { PricingConfiguratorPage } from "../pricing/PricingConfiguratorPage";
import { TemplateGalleryPage } from "../template-gallery/TemplateGalleryPage";
import { TemplatePreviewStudioPage } from "../template-preview/TemplatePreviewStudioPage";
import { GuidedProductDemoPage } from "../demonstrations/GuidedProductDemoPage";
import { BookDemoPage } from "../demo-booking/BookDemoPage";
import { ContactSalesPage } from "../sales-conversion/ContactSalesPage";
import { AboutCompanyPage } from "../company/AboutCompanyPage";
import { TrustCenterPage } from "../trust-center/TrustCenterPage";
import { ResourcesJournalPage } from "../resources/ResourcesJournalPage";
import { editorialResourceCatalog, resourceCategories } from "../resources/resource-catalog";
import { HelpCenterPage } from "../help-center/HelpCenterPage";
import { helpDocumentationCatalog, helpCategories } from "../help-center/help-catalog";
import { FaqDirectoryPage } from "../legal/FaqDirectoryPage";
import { LegalDocumentView } from "../legal/LegalDocumentView";
import { legalDocumentsCatalog } from "../legal/legal-documents-data";

const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: mockReplace,
    prefetch: vi.fn(),
  }),
  usePathname: () => "/marketing-test",
  useSearchParams: () => mockSearchParams,
}));

afterEach(() => {
  cleanup();
  mockReplace.mockReset();
  mockSearchParams = new URLSearchParams();
  vi.restoreAllMocks();
});

describe("Arclivo Connected Campus — Marketing Phase 3 Experiences", () => {
  it("keeps the demo tour and embedded product experience within a single main landmark", () => {
    const { container } = render(createElement(GuidedProductDemoPage));

    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    for (const name of [
      /01 School Administration & Admissions/i,
      /02 Attendance Registers/i,
      /03 Fees & Double-Entry Accounting/i,
      /04 Teacher & Learning Workspace/i,
      /05 Website Builder/i,
      /06 School-Branded Mobile Identity/i,
      /07 Analytics & Institutional Reports/i,
    ]) {
      fireEvent.click(screen.getByRole("tab", { name }));
      expect(container.querySelectorAll("main")).toHaveLength(1);
    }
  });

  it("renders Pricing Configurator with zero fabricated prices when approved plans are absent, and reacts to scale shifts", () => {
    render(
      createElement(PricingConfiguratorPage, {
        catalog: {
          approvedCatalogAvailable: false,
          notice: "Commercial pricing catalog has not yet been finalized for public display. Submit a consultation request for a verified institutional quotation.",
          plans: [],
        },
      }),
    );

    // Must never invent or leak unapproved illustrative seed figures
    expect(screen.queryByText(/₹499/)).toBeNull();
    expect(screen.queryByText(/₹999/)).toBeNull();
    expect(screen.queryByText(/₹2,499/)).toBeNull();
    expect(screen.getByText(/Commercial pricing catalog has not yet been finalized/i)).toBeTruthy();

    const studentsSlider = screen.getByRole("slider", { name: /Estimated Students/i });
    fireEvent.change(studentsSlider, { target: { value: "2200" } });
    expect(screen.getAllByText(/Multi-Branch \/ Institutional Group Tier/i).length).toBeGreaterThan(0);
  });

  it("renders approved SubscriptionPlan pricing accurately when commercial catalog is published", () => {
    render(
      createElement(PricingConfiguratorPage, {
        catalog: {
          approvedCatalogAvailable: true,
          notice: "Active published pricing schedule.",
          plans: [
            {
              planId: "plan-1",
              code: "COMPREHENSIVE_CAMPUS",
              name: "Campus Core",
              description: "Approved school license.",
              isRecommended: true,
              pricing: {
                model: "FIXED",
                currency: "INR",
                prices: { MONTHLY: "1200000" },
              },
              billingCycles: ["MONTHLY"],
              trialDays: 14,
              features: ["erp", "attendance"],
              limits: { maxStudents: "1200" },
              supportLevel: "PRIORITY",
            },
          ],
        },
      }),
    );

    expect(screen.getAllByText(/Campus Core/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/12,000/i).length).toBeGreaterThan(0);
  });

  it("filters 20 authentic templates on /templates and isolates branding changes inside /templates/[slug]", () => {
    const publicTemplates = listPublicWebsiteTemplates();
    expect(publicTemplates.length).toBe(websiteTemplateRegistry.length);

    render(createElement(TemplateGalleryPage, { templates: publicTemplates }));
    const searchInput = screen.getByLabelText(/Search school website templates/i);
    fireEvent.change(searchInput, { target: { value: "Montessori" } });
    expect(screen.getAllByText(/Montessori/i).length).toBeGreaterThan(0);
    cleanup();

    const studioPayload = getPublicTemplateStudioPayload("modern-premium");
    expect(studioPayload).not.toBeNull();
    const { container } = render(createElement(TemplatePreviewStudioPage, { payload: studioPayload! }));

    expect(screen.getByText(/Sandboxed Preview:/i)).toBeTruthy();
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(container.querySelector("#website-main")?.getAttribute("aria-label")).toMatch(/preview/i);
    expect(screen.getByRole("button", { name: "Home" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /00000000-0000-4000-8000/i })).toBeNull();
    const previewRegion = screen.getByRole("region", { name: /preview/i });
    const originalPath = window.location.pathname;
    fireEvent.click(within(previewRegion).getByRole("link", { name: "About Our School" }));
    expect(window.location.pathname).toBe(originalPath);
    expect(screen.getByRole("button", { name: "About" }).getAttribute("aria-pressed")).toBe("true");
    const schoolNameInput = screen.getByLabelText(/Sample School Name/i) as HTMLInputElement;
    fireEvent.change(schoolNameInput, { target: { value: "Greenfield Civic Academy" } });
    expect(screen.getAllByText(/Greenfield Civic Academy/i).length).toBeGreaterThan(0);

    // Must not mutate underlying payload
    expect(studioPayload!.baseSnapshot.school?.schoolName).toBe("Northbridge Heritage Academy");

    const mobileBtn = screen.getByRole("button", { name: /^Mobile$/i });
    fireEvent.click(mobileBtn);
    expect(mobileBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("displays synthetic preview disclosure across Guided Demo modules", () => {
    render(createElement(GuidedProductDemoPage));
    expect(screen.getAllByText(/fictional datasets/i).length).toBeGreaterThan(0);
  });

  it("preserves query attribution, enforces privacy notice separate from promo consent, and posts real idempotent demo requests", async () => {
    mockSearchParams = new URLSearchParams("source=template-preview&template=modern-premium&students=600");

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          referenceCode: "ARC-INQ-20261214-ABCD",
          schoolName: "Sunrise Valley School",
          schedulingStatus: "PENDING_CONFIRMATION",
          productInterests: ["website-builder"],
        },
        error: null,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(createElement(BookDemoPage));
    expect(screen.getByText("modern-premium")).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Full Name \*/i), { target: { value: "Arjun Mehta" } });
    fireEvent.change(screen.getByLabelText(/Role \/ Designation \*/i), { target: { value: "Principal" } });
    fireEvent.change(screen.getByLabelText(/Official Email \*/i), { target: { value: "principal@sunrise.edu" } });
    fireEvent.change(screen.getByLabelText(/Phone \/ Direct Number \*/i), { target: { value: "+91 9811112222" } });
    fireEvent.change(screen.getByLabelText(/School or Institution Name \*/i), { target: { value: "Sunrise Valley School" } });
    fireEvent.change(screen.getByLabelText(/City \*/i), { target: { value: "Pune" } });
    fireEvent.change(screen.getByLabelText(/State \/ Province \*/i), { target: { value: "Maharashtra" } });

    // Submit without accepting privacy notice -> blocks submission cleanly
    fireEvent.click(screen.getByRole("button", { name: /Request Consultation/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/privacy notice/i);
    expect(fetchMock).not.toHaveBeenCalled();

    // Accept only required privacy notice; promo consent remains unchecked
    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes[0]!.checked).toBe(false);
    expect(checkboxes[1]!.checked).toBe(false);
    fireEvent.click(checkboxes[0]!);
    fireEvent.click(screen.getByRole("button", { name: /Request Consultation/i }));

    await waitFor(() => {
      expect(screen.getByText(/ARC-INQ-20261214-ABCD/)).toBeTruthy();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, reqInit] = fetchMock.mock.calls[0]!;
    expect(reqInit.headers["Idempotency-Key"]).toMatch(/^demo_/);
    const parsedBody = JSON.parse(reqInit.body as string) as Record<string, unknown>;
    expect(parsedBody.privacyNoticeAccepted).toBe(true);
    expect(parsedBody.promotionalConsent).toBe(false);
    expect(parsedBody.selectedTemplateSlug).toBe("modern-premium");
  });

  it("displays an honest error instead of fabricating confirmation when demo intake persistence returns 503", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({
          data: null,
          error: { code: "PERSISTENCE_UNAVAILABLE", message: "Database service is temporarily unavailable." },
        }),
      }),
    );

    render(createElement(BookDemoPage));
    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    fireEvent.click(checkboxes[0]!);
    fireEvent.click(screen.getByRole("button", { name: /Request Consultation/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toMatch(/unavailable/i);
    });
    expect(screen.queryByText(/ARC-INQ-/i)).toBeNull();
  });

  it("routes Existing Customer Support to authenticated portal login inside /contact without creating a sales lead", () => {
    render(createElement(ContactSalesPage));
    fireEvent.click(screen.getByRole("button", { name: /Existing Customer Support/i }));

    const loginLink = screen.getByRole("link", { name: /Sign In to Support Portal/i });
    expect(loginLink.getAttribute("href")).toBe("/login");
    expect(screen.queryByRole("button", { name: /Submit Inquiry/i })).toBeNull();
  });

  it("excludes DRAFT resources, distinguishes mobile preview docs, avoids fabricated certifications, and surfaces legal draft notices", () => {
    const publishedResources = editorialResourceCatalog
      .filter((r) => r.status === "PUBLISHED")
      .map((r) => ({
        slug: r.slug,
        categorySlug: r.categorySlug,
        title: r.title,
        subtitle: r.subtitle,
        summary: r.summary,
        byline: r.byline,
        publishedAt: r.publishedAt,
        readingMinutes: r.readingMinutes,
        featured: Boolean(r.featured),
      }));
    const draftResources = editorialResourceCatalog.filter((r) => r.status === "DRAFT");
    expect(draftResources.length).toBeGreaterThan(0);

    render(createElement(ResourcesJournalPage, { articles: publishedResources, categories: resourceCategories }));
    for (const draft of draftResources) {
      expect(screen.queryByText(draft.title)).toBeNull();
    }
    cleanup();

    render(createElement(HelpCenterPage, { articles: helpDocumentationCatalog, categories: helpCategories }));
    expect(screen.getAllByText(/Preview Readiness/i).length).toBeGreaterThan(0);
    cleanup();

    render(createElement(TrustCenterPage));
    expect(screen.getByText(/No fabricated certifications/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Inspect Live Runtime Health/i }).getAttribute("href")).toBe("/status");
    cleanup();

    render(createElement(AboutCompanyPage));
    expect(screen.getByRole("heading", { level: 1, name: /Infrastructure for schools/i })).toBeTruthy();
    cleanup();

    render(createElement(FaqDirectoryPage));
    expect(screen.getByRole("heading", { level: 1, name: /Direct answers across every department/i })).toBeTruthy();
    cleanup();

    render(createElement(LegalDocumentView, { document: legalDocumentsCatalog.PRIVACY }));
    expect(screen.getByText(/Pending Authorized Legal \/ Commercial Sign-Off/i)).toBeTruthy();
  });
});
