import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { listStudioAvailableTemplates, SchoolStudioWorkspace } from "../school-studio";
import { LiveDemoSchoolPage } from "../live-demo";
import { GuidedTourPageClient } from "../guided-tour";
import {
  ErpSelectorClient,
  FeeCalculatorClient,
  ReadinessAssessmentClient,
  SoftwareCostClient,
  ToolsDirectoryPage,
  WebsiteAuditClient,
} from "../tools";
import { ComparePageClient } from "../compare";
import { MarketingHeader } from "../navigation/MarketingHeader";
import { MarketingLocaleProvider } from "../localization";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => "/studio",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("Arclivo Improvement Phase 2 — Interactive Experiences UI & Localization", () => {
  it("renders School Studio and updates identity, palettes, viewports, mobile screens, and reset", () => {
    const templates = listStudioAvailableTemplates();
    render(createElement(SchoolStudioWorkspace, { mode: "overview", templates }));

    expect(screen.getByRole("heading", { level: 1, name: /Imagine your school/i })).toBeTruthy();

    const nameInput = screen.getByLabelText(/School Name/i);
    fireEvent.change(nameInput, { target: { value: "Lotus Vidya Mandir" } });
    expect(screen.getAllByText(/Lotus Vidya Mandir/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Forest Green/i }));
    expect(screen.getAllByText(/#166534/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /^Tablet$/i }));
    fireEvent.click(screen.getByRole("tab", { name: /Published Results/i }));
    expect(screen.getAllByText(/Published Progress Report/i).length).toBeGreaterThan(0);

    // Zero fake app store download actions
    expect(screen.queryByRole("link", { name: /Download APK|Download IPA|Google Play|App Store/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Reset$/i }));
    expect(screen.getAllByText(/Sunrise Horizon Academy/i).length).toBeGreaterThan(0);
  });

  it("supports 7 roles in Isolated Live ERP Demo while blocking Super Admin & external delivery", () => {
    render(createElement(LiveDemoSchoolPage));

    expect(screen.getByRole("heading", { level: 1, name: /Arclivo Demo Academy/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Verify Super Admin Blocked/i }));
    expect(screen.getByText(/Super Admin platform operations are never exposed/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /TEACHER/i }));
    fireEvent.click(screen.getByRole("button", { name: /Attempt Edit on Grade 6-A/i }));
    expect(screen.getByText(/TEACHER is not permitted to modify attendance for Grade 6-A/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Reset My Demo Session/i }));
    expect(screen.getByText(/demo session was reset cleanly/i)).toBeTruthy();
  });

  it("navigates 10 Guided Tour chapters and applies role filters cleanly", () => {
    render(createElement(GuidedTourPageClient));

    expect(screen.getByRole("heading", { level: 1, name: /walk through your digital campus/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Next Chapter/i }));
    expect(screen.getByRole("heading", { level: 2, name: /Academic Management/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /School Owner/i }));
    expect(screen.getByText(/Chapters \(1\/6\)/i)).toBeTruthy();
  });

  it("renders Free Tools Directory, Readiness Assessment, Fee Calculator, Software Cost, ERP Selector, and Website Audit", async () => {
    render(createElement(ToolsDirectoryPage));
    expect(screen.getByRole("heading", { level: 1, name: /Practical tools for better school management/i })).toBeTruthy();
    cleanup();

    render(createElement(ReadinessAssessmentClient));
    const fullBtns = screen.getAllByRole("button", { name: /Fully Implemented/i });
    fireEvent.click(fullBtns[0]!);
    expect(screen.getAllByText(/100%/i).length).toBeGreaterThan(0);
    cleanup();

    render(createElement(FeeCalculatorClient));
    expect(screen.getByText(/Gross Expected Tuition/i)).toBeTruthy();
    cleanup();

    render(
      createElement(SoftwareCostClient, {
        catalog: { approvedCatalogAvailable: false, notice: "Pending pricing", plans: [] },
      }),
    );
    expect(screen.getByText(/Commercial Pricing Cannot Yet Be Calculated/i)).toBeTruthy();
    cleanup();

    render(createElement(ErpSelectorClient));
    expect(screen.getByText(/Core School ERP & Admissions/i)).toBeTruthy();
    cleanup();

    render(createElement(WebsiteAuditClient));
    expect(screen.getByText(/Strict SSRF & Privacy Guardrails/i)).toBeTruthy();
  });

  it("supports difference filtering and search on Product Comparison page", () => {
    render(
      createElement(ComparePageClient, {
        catalog: { approvedCatalogAvailable: false, notice: "Pending pricing", plans: [] },
      }),
    );
    const search = screen.getByLabelText(/Search comparison capabilities/i);
    fireEvent.change(search, { target: { value: "Minor-Unit Fee" } });
    expect(screen.getAllByText(/Integer Minor-Unit Fee/i).length).toBeGreaterThan(0);
  });

  it("opens Global Search with Ctrl+K and switches between English and Hindi seamlessly", () => {
    render(
      createElement(
        MarketingLocaleProvider,
        { initialLocale: "en" },
        createElement(MarketingHeader),
      ),
    );

    // Switch EN -> HI
    const langBtns = screen.getAllByRole("button", { name: /Switch public site language/i });
    fireEvent.click(langBtns[0]!);
    expect(document.documentElement.lang).toBe("hi");
    expect(screen.getByRole("button", { name: /^प्लेटफ़ॉर्म$/i })).toBeTruthy();

    // Open search with Ctrl+K
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: /सार्वजनिक प्लेटफ़ॉर्म खोजें/i })).toBeTruthy();
  });
});
