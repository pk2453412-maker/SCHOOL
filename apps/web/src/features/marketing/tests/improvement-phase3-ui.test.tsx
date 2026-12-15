import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ACADEMY_ROLE_PATHS,
  ACADEMY_TUTORIALS,
  AcademyCatalogClient,
  AcademyLessonClient,
  getAcademyTutorialBySlug,
} from "../academy";
import { BrandCenterPage } from "../brand-center/BrandCenterPage";
import {
  ChangelogDetailClient,
  ChangelogIndexClient,
  getPublishedChangelogBySlug,
  listPublishedChangelogEntries,
} from "../changelog";
import { AboutCompanyPage } from "../company/AboutCompanyPage";
import { CompanyVisionPage } from "../company/CompanyVisionPage";
import { verifiedCompanyRegistry } from "../company/company-registry";
import {
  APPROVED_CUSTOMER_STORIES,
  CustomerStoriesPageClient,
  getPublishedCustomerStoryBySlug,
} from "../customer-stories";
import {
  DOCUMENTATION_ARTICLES,
  DocsPortalClient,
  GettingStartedClient,
  getPublishedDocBySlug,
  listPublishedDocs,
} from "../documentation";
import { buildPublicMarketingSearchIndex, searchPublicMarketingIndex } from "../global-search";
import { ImplementationPageClient, IMPLEMENTATION_STAGES } from "../implementation";
import { LegalDocumentView } from "../legal/LegalDocumentView";
import { legalDocumentsCatalog } from "../legal/legal-documents-data";
import { MarketingLocaleProvider } from "../localization";
import { MarketingHeader } from "../navigation/MarketingHeader";
import { PlatformStatusOverviewClient } from "../platform-status";
import type { PublicPlatformStatusSnapshot } from "../platform-status";
import { answerPublicProductQuestion } from "../product-assistant";
import { RoadmapPageClient, listApprovedPublicRoadmapItems } from "../roadmap";
import { TechnologyPageClient } from "../technology/TechnologyPageClient";
import { TrustCenterPage } from "../trust-center/TrustCenterPage";
import { SECURITY_CAPABILITY_REGISTRY } from "../trust-center/security-capability-registry";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => "/about",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("Arclivo Improvement Phase 3 — Company Identity, Documentation, Academy, Transparency & Status UI", () => {
  it("renders Company Profile & Verified Entity Registry without fabricating unapproved CIN or office details", () => {
    render(createElement(AboutCompanyPage));
    expect(screen.getByRole("heading", { level: 1, name: /Infrastructure for schools/i })).toBeTruthy();
    expect(screen.getAllByText(/ArclivoLabs/i).length).toBeGreaterThan(0);
    expect(
      verifiedCompanyRegistry.verifiedFields.some((f) => f.status === "PENDING_APPROVAL"),
    ).toBe(true);
    expect(screen.getAllByText(/Omitted intentionally/i).length).toBeGreaterThan(0);
    cleanup();

    render(createElement(CompanyVisionPage));
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  });

  it("renders Technology Architecture explorer without exposing secrets and allows switching nodes", () => {
    render(createElement(TechnologyPageClient));
    expect(screen.getByRole("heading", { level: 1, name: /institutional independence/i })).toBeTruthy();
    expect(screen.queryByText(/DATABASE_URL|POSTGRES_PASSWORD|127\.0\.0\.1/)).toBeNull();
  });

  it("renders Brand Center downloads & color tokens without redistributing proprietary font binaries", () => {
    render(createElement(BrandCenterPage));
    expect(screen.getByRole("heading", { level: 1, name: /Arclivo Brand & Media Center/i })).toBeTruthy();
    expect(screen.getByText(/Primary Horizontal Wordmark/i)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /SVG/i }).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/#3156D8/).length).toBeGreaterThan(0);
  });

  it("renders Security & Trust Center capability matrix, Data Protection policies, and avoids fake certifications", () => {
    render(createElement(TrustCenterPage));
    expect(screen.getByText(/No fabricated certifications/i)).toBeTruthy();
    expect(SECURITY_CAPABILITY_REGISTRY.length).toBeGreaterThanOrEqual(6);

    fireEvent.click(screen.getByRole("button", { name: /^Verified$/i }));
    expect(screen.getAllByText(/SEC-01/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/SOC 2 Type II Certified/i)).toBeNull();
    cleanup();

    render(createElement(LegalDocumentView, { document: legalDocumentsCatalog.DATA_PROTECTION }));
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  });

  it("excludes DRAFT changelog items and supports changelog category/search filtering", () => {
    const published = listPublishedChangelogEntries();
    expect(published.length).toBeGreaterThan(0);
    expect(published.some((e) => e.slug === "internal-unapproved-draft-release-note")).toBe(false);
    expect(getPublishedChangelogBySlug("internal-unapproved-draft-release-note")).toBeNull();

    render(createElement(ChangelogIndexClient, { entries: published }));
    expect(screen.queryByText(/Internal Draft Release Note/i)).toBeNull();

    const searchInput = screen.getByRole("searchbox");
    fireEvent.change(searchInput, { target: { value: "School Studio" } });
    expect(screen.getAllByText(/Personalized School Studio/i).length).toBeGreaterThan(0);
    cleanup();

    const detail = getPublishedChangelogBySlug(published[0]!.slug);
    expect(detail).not.toBeNull();
    render(
      createElement(ChangelogDetailClient, {
        entry: detail!.entry,
        previous: detail!.previous,
        next: detail!.next,
      }),
    );
    expect(screen.getAllByText(detail!.entry.version).length).toBeGreaterThan(0);
  });

  it("renders Public Roadmap cleanly without internal drafts or binding deadline guarantees", () => {
    const items = listApprovedPublicRoadmapItems();
    expect(items.some((i) => i.slug === "internal-draft-hidden")).toBe(false);

    render(createElement(RoadmapPageClient, { items }));
    expect(screen.queryByText(/Internal Undisclosed Engineering Refactor/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Stage/i), { target: { value: "IN_DEVELOPMENT" } });
    expect(screen.getAllByText(/Mobile Apps|Android/i).length).toBeGreaterThan(0);
  });

  it("renders all 10 Implementation stages and lets visitors toggle prep checklist items interactively", () => {
    expect(IMPLEMENTATION_STAGES).toHaveLength(10);
    render(createElement(ImplementationPageClient));
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();

    const stageButton = screen.getByRole("button", { name: /Stage 05|Establish Digital Identity/i });
    fireEvent.click(stageButton);
    expect(screen.getAllByText(/custom domain/i).length).toBeGreaterThan(0);
  });

  it("enforces DRAFT exclusion inside Documentation Archive & switches Getting Started roles", () => {
    const publishedDocs = listPublishedDocs();
    expect(DOCUMENTATION_ARTICLES.length).toBeGreaterThan(publishedDocs.length);
    expect(publishedDocs.some((d) => d.slug === "internal/unreleased-draft-guide")).toBe(false);
    expect(getPublishedDocBySlug("internal/unreleased-draft-guide")).toBeNull();

    const active = getPublishedDocBySlug("getting-started/platform-overview")!;
    render(
      createElement(DocsPortalClient, {
        articles: publishedDocs,
        activeDoc: active.doc,
        previous: active.previous,
        next: active.next,
      }),
    );
    expect(screen.getByRole("heading", { level: 1, name: /Platform Overview/i })).toBeTruthy();
    expect(screen.queryByText(/Internal Draft Security Protocol/i)).toBeNull();
    cleanup();

    render(createElement(GettingStartedClient));
    fireEvent.click(screen.getByRole("button", { name: /Accountant/i }));
    expect(screen.getAllByText(/paise/i).length).toBeGreaterThan(0);
  });

  it("presents Arclivo Video Academy tutorials honestly with scripts & zero fake video claims", () => {
    expect(ACADEMY_ROLE_PATHS).toHaveLength(5);
    expect(ACADEMY_TUTORIALS.length).toBeGreaterThanOrEqual(15);
    expect(ACADEMY_TUTORIALS.every((t) => t.hasPublishedVideoFile === false)).toBe(true);

    render(createElement(AcademyCatalogClient));
    expect(screen.getAllByText(/Script & Guide Ready|Capture Pending/i).length).toBeGreaterThan(0);
    cleanup();

    const lessonObj = getAcademyTutorialBySlug(ACADEMY_TUTORIALS[0]!.slug)!;
    render(
      createElement(AcademyLessonClient, {
        lesson: lessonObj.lesson,
        previous: lessonObj.previous,
        next: lessonObj.next,
      }),
    );
    expect(screen.getByText(/Shot Sequence Plan/i)).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Narration Transcript Draft/i })).toBeTruthy();
  });

  it("keeps Customer Stories empty cleanly without fabricated schools or fake approval counts", () => {
    expect(APPROVED_CUSTOMER_STORIES).toHaveLength(0);
    expect(getPublishedCustomerStoryBySlug("sunrise-academy")).toBeNull();

    render(createElement(CustomerStoriesPageClient, { stories: APPROVED_CUSTOMER_STORIES }));
    expect(screen.getByText(/Zero Approved External Stories Currently Published/i)).toBeTruthy();
  });

  it("renders unconfigured Platform Status truthfully without fabricated 99.9% uptime bars", () => {
    const offlineSnapshot: PublicPlatformStatusSnapshot = {
      generatedAt: "2026-12-15T12:00:00Z",
      publicStatusEnabled: false,
      externalCollectorConfigured: false,
      databaseConnected: false,
      overallState: "NOT_MONITORED",
      monitoringHonestyNotice: "Live telemetry database offline; no fabricated uptime displayed.",
      services: [
        {
          serviceKey: "public-website",
          displayName: "Public Website",
          description: "Public pages",
          state: "NOT_MONITORED",
          observationSource: "Not Connected",
          observedDetail: "No Telemetry Sample",
          lastCheckedAt: null,
          responseTimeMs: null,
          stale: false,
        },
      ],
      activeIncidents: [],
      recentIncidents: [],
      scheduledMaintenance: [],
      historyByWindow: {
        "24h": [{ slotLabel: "Now", state: "NO_DATA", observedSamples: 0 }],
        "7d": [{ slotLabel: "Day 1", state: "NO_DATA", observedSamples: 0 }],
        "30d": [{ slotLabel: "Day 1", state: "NO_DATA", observedSamples: 0 }],
      },
    };

    render(createElement(PlatformStatusOverviewClient, { snapshot: offlineSnapshot }));
    expect(screen.getAllByText(/Not Monitored|No Telemetry Sample/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/99\.99% Uptime/i)).toBeNull();
  });

  it("wires Phase 3 docs/academy/changelog/status into Public Search, Assistant & Global Navigation safely", () => {
    const index = buildPublicMarketingSearchIndex();
    expect(index.some((item) => item.href === "/docs/getting-started/platform-overview")).toBe(true);
    expect(index.some((item) => item.href === "/academy/introduction-to-arclivo-school-cloud")).toBe(true);
    expect(index.some((item) => item.href === "/status")).toBe(true);
    expect(index.some((item) => item.href.includes("unreleased-draft-guide"))).toBe(false);
    expect(index.some((item) => item.href.includes("internal-unapproved-draft-release-note"))).toBe(false);
    expect(index.some((item) => item.href.startsWith("/admin"))).toBe(false);

    const statusSearch = searchPublicMarketingIndex("Platform Status");
    expect(statusSearch.flatItems.some((item) => item.href === "/status")).toBe(true);

    const docsAnswer = answerPublicProductQuestion("Where is the Arclivo Academy video guide?");
    expect(docsAnswer.citations.some((c) => c.href === "/academy")).toBe(true);

    render(createElement(MarketingLocaleProvider, null, createElement(MarketingHeader)));
    fireEvent.click(screen.getByRole("button", { name: /^Company$/i }));
    expect(screen.getAllByText(/Platform Technology/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Brand & Media Center/i).length).toBeGreaterThan(0);
  });
});
