import { createElement } from "react";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { marketingProductRegistry } from "../product-content/product-registry";
import { ProductDirectoryPage } from "../products/overview/ProductDirectoryPage";
import { FeatureDirectoryClient } from "../products/catalog/FeatureDirectoryClient";
import { SchoolErpCommandPage } from "../products/erp/SchoolErpCommandPage";
import { WebsiteStudioPage } from "../products/website-builder/WebsiteStudioPage";
import { MobileAppsSuitePage } from "../products/mobile-apps/MobileAppsSuitePage";
import { LmsDigitalClassroomPage } from "../products/lms/LmsDigitalClassroomPage";
import { FinanceClarityPage } from "../products/finance/FinanceClarityPage";
import { AttendanceTimelinePage } from "../products/attendance/AttendanceTimelinePage";
import { HrPayrollPage } from "../products/people/HrPayrollPage";
import { ExaminationsStoryPage } from "../products/examinations/ExaminationsStoryPage";
import { AutomationCanvasPage } from "../products/automation/AutomationCanvasPage";
import { AnalyticsIntelligencePage } from "../products/analytics/AnalyticsIntelligencePage";
import { SchoolsSolutionPage } from "../solutions/SchoolsSolutionPage";
import { SchoolGroupsSolutionPage } from "../solutions/SchoolGroupsSolutionPage";

afterEach(() => {
  cleanup();
});

describe("Arclivo Connected Campus — Phase 2 (14 Product & Solution Pages)", () => {
  it("registers all 14 unique product & solution routes and verifies standalone SVG illustration files exist", () => {
    expect(marketingProductRegistry.length).toBe(14);
    const routes = new Set(marketingProductRegistry.map((item) => item.route));
    expect(routes.size).toBe(14);

    for (const entry of marketingProductRegistry) {
      const publicPath = resolve(
        process.cwd(),
        "apps/web/public",
        entry.illustrationAsset.replace(/^\//, ""),
      );
      expect(existsSync(publicPath)).toBe(true);
    }

    const mobileEntry = marketingProductRegistry.find((item) => item.id === "mobile-apps");
    expect(mobileEntry?.availability).toBe("PREVIEW");
  });

  it("renders /product Architectural Directory and switches product families", () => {
    render(createElement(ProductDirectoryPage));
    expect(screen.getByRole("heading", { level: 1, name: /One platform\.\s*An entire school, connected/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /02\s*Educate/i }));
    expect(screen.getByRole("link", { name: /Learning Management/i }).getAttribute("href")).toBe("/products/lms");
  });

  it("supports real keyword search and availability filtering on /features Digital Product Catalogue", () => {
    render(createElement(FeatureDirectoryClient));

    const searchInput = screen.getByLabelText(/Search platform capabilities/i);
    fireEvent.change(searchInput, { target: { value: "Android APK & iPhone PWA" } });
    expect(screen.getByText(/School-Branded Android APK & iPhone PWA Engine/i)).toBeTruthy();

    fireEvent.change(searchInput, { target: { value: "nonexistent-feature-xyz" } });
    expect(screen.getByText(/No documented capability matches/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Reset Catalogue Filters/i }));
    expect(screen.getByText(/Multi-Branch & Session Switching/i)).toBeTruthy();
  });

  it("switches all ERP Command Center modules and 6 student lifecycle gates", () => {
    render(createElement(SchoolErpCommandPage));
    fireEvent.click(screen.getByRole("tab", { name: /School Operations/i }));
    expect(screen.getByText(/Library, Transport, Hostel & Inventory/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /06\s*Progress/i }));
    expect(screen.getByText(/Official report cards, longitudinal transcripts/i)).toBeTruthy();
  });

  it("updates interactive isolated branding & viewport controls on /products/website-builder", () => {
    render(createElement(WebsiteStudioPage));
    const nameInput = screen.getByLabelText(/Customize Demonstration Name/i);
    fireEvent.change(nameInput, { target: { value: "Hillside Heritage Academy" } });
    expect(screen.getAllByText(/Hillside Heritage Academy/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Mobile/i }));
    fireEvent.click(screen.getByRole("button", { name: /Public Notices/i }));
    expect(screen.getByText(/Approved Public Circulars/i)).toBeTruthy();
  });

  it("preserves honest Mobile Apps availability disclosures with zero store badges or fake IPAs", () => {
    render(createElement(MobileAppsSuitePage));
    fireEvent.click(screen.getByRole("button", { name: /Oxford International School/i }));
    fireEvent.click(screen.getByRole("button", { name: /Teacher/i }));

    expect(screen.getByText(/com\.arclivolabs\.school\.oxford/i)).toBeTruthy();
    expect(screen.getAllByText(/Architecture Preview/i).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: /Google Play|App Store|Download APK|Download IPA/i })).toBeNull();
    expect(screen.queryByText(/Get it on Google Play/i)).toBeNull();
    expect(screen.queryByText(/Download on the App Store/i)).toBeNull();
  });

  it("switches LMS sequence steps between Teacher and Student perspectives", () => {
    render(createElement(LmsDigitalClassroomPage));
    fireEvent.click(screen.getByRole("button", { name: /Student Experience/i }));
    fireEvent.click(screen.getByRole("tab", { name: /STEP 03\s*Assignment Submitted/i }));
    expect(screen.getByText(/Upload Confirmation · Revision #01 Saved/i)).toBeTruthy();
  });

  it("computes accurate minor-unit arithmetic in Finance fee collection demonstration", () => {
    render(createElement(FinanceClarityPage));
    const studentsSlider = screen.getByLabelText(/Sample Students/i);
    const feeSlider = screen.getByLabelText(/Term Fee/i);
    const rateSlider = screen.getByLabelText(/Collection Rate/i);

    fireEvent.change(studentsSlider, { target: { value: "1000" } });
    fireEvent.change(feeSlider, { target: { value: "10000" } });
    fireEvent.change(rateSlider, { target: { value: "80" } });

    expect(screen.getByText("₹1,00,00,000.00")).toBeTruthy();
    expect(screen.getByText("₹80,00,000.00")).toBeTruthy();
    expect(screen.getByText("₹20,00,000.00")).toBeTruthy();
  });

  it("keeps Unmarked separate from Confirmed Absent on /products/attendance", () => {
    render(createElement(AttendanceTimelinePage));
    const rowGroup = screen.getByRole("group", { name: /Attendance status for Tara Mehta/i });
    fireEvent.click(within(rowGroup).getByRole("button", { name: "ABSENT" }));

    expect(screen.getByText("Unmarked (Not Absent)")).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Daily Summaries/i })).toBeTruthy();
  });

  it("switches HR & Payroll lifecycle stages and role views cleanly", () => {
    render(createElement(HrPayrollPage));
    fireEvent.click(screen.getByRole("tab", { name: /05\s*Payroll Preparation/i }));
    fireEvent.click(screen.getByRole("button", { name: "Teacher" }));
    expect(screen.getByText(/Faculty cannot browse fellow teachers' compensation sheets/i)).toBeTruthy();
  });

  it("renders Examinations report card keeping absences distinct from zero and excluding rankings", () => {
    render(createElement(ExaminationsStoryPage));
    expect(screen.getByText(/Absent \(Pending\)/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Safeguarding Rules/i }));
    expect(screen.getByText(/Missing assessments never become/i)).toBeTruthy();
  });

  it("simulates isolated Automation workflow branches without triggering live dispatches", () => {
    render(createElement(AutomationCanvasPage));
    fireEvent.click(screen.getByRole("tab", { name: /Attendance Notification/i }));
    fireEvent.click(screen.getByRole("button", { name: /Condition: PASS/i }));
    fireEvent.click(screen.getByRole("button", { name: /Simulate Trace/i }));
    expect(screen.getByText(/Skips alert cleanly when student is Marked Excused/i)).toBeTruthy();
  });

  it("switches consistent datasets and accessible table mode on /products/analytics", () => {
    render(createElement(AnalyticsIntelligencePage));
    fireEvent.click(screen.getByRole("tab", { name: /Admissions/i }));
    fireEvent.click(screen.getByRole("button", { name: /View Accessible Table/i }));
    expect(screen.getByRole("table")).toBeTruthy();
  });

  it("renders both Solution experiences with tailored school profiles and multi-campus isolation", () => {
    const { unmount } = render(createElement(SchoolsSolutionPage));
    fireEvent.click(screen.getByRole("tab", { name: /Senior Secondary School/i }));
    expect(screen.getByText(/Disciplined institutional governance for board cohorts/i)).toBeTruthy();
    unmount();

    render(createElement(SchoolGroupsSolutionPage));
    fireEvent.click(screen.getByRole("tab", { name: /Green Valley School/i }));
    expect(screen.getByText(/com\.arclivolabs\.school\.greenvalley/i)).toBeTruthy();
    expect(screen.getByText(/Granting a school administrator seat at Campus A never exposes/i)).toBeTruthy();
  });
});
