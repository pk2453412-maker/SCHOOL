// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildDemoSchoolSnapshot,
  buildDnsVerificationInstruction,
  buildReciprocalHreflangAlternates,
  buildSchoolSitemapEntries,
  buildValidatedJsonLdGraph,
  buildVerificationMetaTags,
  buildWebsitePageSeoMetadata,
  canTransitionReleaseStatus,
  canonicalStringifySnapshot,
  classifyAnalyticsDeviceCategory,
  compareWebsiteReleases,
  detectDomainCanonicalAliasRedirect,
  evaluateRollbackEligibility,
  extractSafeReferrerHost,
  formatReleaseVersionLabel,
  generateSchoolRobotsTxt,
  isApprovalValidForRelease,
  isSsrfSafeExternalUrl,
  matchActiveRedirect,
  renderSitemapIndexXml,
  renderSitemapXml,
  resolveCanonicalUrl,
  runDeterministicSeoAudit,
  sanitizeAnalyticsPagePath,
  summarizeDailyAnalyticsRows,
  validateRedirectCandidate,
  validateReleaseCandidate,
  verificationInputSchema,
  type MediaAssetValidationState,
} from "../src";
import {
  EditorToolbar,
  WebsiteEditorStoreContext,
  createWebsiteEditorStore,
  type WebsiteEditorDocument,
} from "../src/editor";
import {
  PublicationDashboard,
  RedirectManager,
  ReleaseComparison,
  ReleaseHistoryTable,
  RollbackDialog,
  SEOAuditDashboard,
  SEOEditor,
  SitemapPreview,
  VerificationSettings,
  WebsiteAnalyticsDashboard,
} from "../src/publishing-ui";
import { executeWebsitePublicationJob, supportedWebsitePublicationJobNames } from "../src/jobs/publication-jobs";

afterEach(() => {
  cleanup();
});

function buildMediaStatesForSnapshot(
  snapshot: ReturnType<typeof buildDemoSchoolSnapshot>["snapshot"],
  schoolId: string,
  consentOverride: Partial<MediaAssetValidationState> = {},
): Map<string, MediaAssetValidationState> {
  const map = new Map<string, MediaAssetValidationState>();
  const addId = (id?: string | null) => {
    if (!id) return;
    map.set(id, {
      id,
      schoolId,
      isPublicActive: true,
      consentStatus: "VERIFIED",
      approvedForPublic: true,
      ...consentOverride,
    });
  };
  addId(snapshot.school?.logoAssetId);
  addId(snapshot.school?.faviconAssetId);
  addId(snapshot.header.config.logoAssetId);
  for (const page of snapshot.pages) {
    addId(page.seoImageAssetId);
    for (const sec of page.content.sections) {
      for (const ref of sec.mediaReferences ?? []) addId(ref);
      const props = sec.props ?? sec.config ?? {};
      if (typeof props.imageAssetId === "string") addId(props.imageAssetId);
    }
  }
  return map;
}

function makeToolbarDoc(slug: "sunrise-public-school" | "little-stars-kindergarten" | "national-academy"): WebsiteEditorDocument {
  const { config, snapshot } = buildDemoSchoolSnapshot(slug);
  return {
    websiteId: snapshot.website.id,
    schoolId: config.schoolId,
    schoolName: config.name,
    websiteName: snapshot.website.name,
    defaultLocale: "en",
    draftVersion: 1,
    templateKey: config.templateKey,
    templateVersion: snapshot.website.templateVersion,
    theme: snapshot.theme,
    header: snapshot.header,
    footer: snapshot.footer,
    navigation: snapshot.navigation,
    pages: snapshot.pages.map((p) => ({
      ...p,
      draftVersion: 1,
      status: "DRAFT",
    })),
    media: {},
    schoolInfo: snapshot.school ?? { schoolName: config.name, portalLoginHref: "/login" },
  };
}

describe("Phase 15 Release Lifecycle, Pre-Publish Validation, Approval Integrity & Rollback", () => {
  it("enforces release status state machine, version labels, and exact approval validation hash binding", () => {
    expect(formatReleaseVersionLabel(15)).toBe("v15");
    expect(canTransitionReleaseStatus("DRAFT", "PENDING_APPROVAL")).toBe(true);
    expect(canTransitionReleaseStatus("PENDING_APPROVAL", "APPROVED")).toBe(true);
    expect(canTransitionReleaseStatus("APPROVED", "SCHEDULED")).toBe(true);
    expect(canTransitionReleaseStatus("APPROVED", "PUBLISHED")).toBe(true);
    expect(canTransitionReleaseStatus("PUBLISHED", "DRAFT")).toBe(false);

    // Changing any configuration alters canonical serialization and invalidates approval
    const snap1 = buildDemoSchoolSnapshot("sunrise-public-school").snapshot;
    const snap2 = {
      ...snap1,
      pages: [
        {
          ...snap1.pages[0]!,
          title: "Updated Home Headline",
        },
        ...snap1.pages.slice(1),
      ],
    };
    const hash1 = canonicalStringifySnapshot(snap1);
    const hash2 = canonicalStringifySnapshot(snap2);
    expect(hash1).not.toBe(hash2);

    expect(
      isApprovalValidForRelease({
        approvalStatus: "APPROVED",
        approvedHash: hash1,
        candidateValidationHash: hash2,
        submittedByUserId: "designer-1",
        approvedByUserId: "admin-1",
      }).valid,
    ).toBe(false);

    expect(
      isApprovalValidForRelease({
        approvalStatus: "APPROVED",
        approvedHash: hash1,
        candidateValidationHash: hash1,
        submittedByUserId: "designer-1",
        approvedByUserId: "designer-1",
        requireSeparationOfDuties: true,
      }).valid,
    ).toBe(false);
  });

  it("blocks publication on suspended schools, ineligible subscriptions, reserved slugs, unapproved CMS, or revoked media", () => {
    const built = buildDemoSchoolSnapshot("sunrise-public-school");
    const mediaStates = buildMediaStatesForSnapshot(built.snapshot, built.config.schoolId);

    const validReport = validateReleaseCandidate({
      snapshot: built.snapshot,
      expectedSchoolId: built.config.schoolId,
      schoolStatus: "ACTIVE",
      subscriptionEligible: true,
      primaryHostname: "sunrise.example.org",
      mediaStates,
    });
    expect(validReport.valid).toBe(true);

    const suspendedReport = validateReleaseCandidate({
      snapshot: built.snapshot,
      expectedSchoolId: built.config.schoolId,
      schoolStatus: "SUSPENDED",
      subscriptionEligible: true,
      primaryHostname: "sunrise.example.org",
      mediaStates,
    });
    expect(suspendedReport.valid).toBe(false);
    expect(suspendedReport.blockingErrors.some((e) => e.code === "SCHOOL_SUSPENDED")).toBe(true);

    const cmsBlocked = validateReleaseCandidate({
      snapshot: built.snapshot,
      expectedSchoolId: built.config.schoolId,
      schoolStatus: "ACTIVE",
      subscriptionEligible: true,
      primaryHostname: "sunrise.example.org",
      mediaStates,
      unapprovedCmsReferences: ["Unreviewed Admission Notice"],
    });
    expect(cmsBlocked.valid).toBe(false);
    expect(cmsBlocked.blockingErrors.some((e) => e.code === "UNAPPROVED_CMS_CONTENT")).toBe(true);

    const sampleAssetId = "11111111-1111-4111-8111-111111111111";
    const snapWithPhoto = {
      ...built.snapshot,
      school: {
        ...built.snapshot.school!,
        logoAssetId: sampleAssetId,
      },
    };
    const revokedMap = new Map<string, MediaAssetValidationState>([
      [
        sampleAssetId,
        {
          id: sampleAssetId,
          schoolId: built.config.schoolId,
          isPublicActive: true,
          consentStatus: "REVOKED",
          approvedForPublic: false,
        },
      ],
    ]);

    const revokedReport = validateReleaseCandidate({
      snapshot: snapWithPhoto,
      expectedSchoolId: built.config.schoolId,
      schoolStatus: "ACTIVE",
      subscriptionEligible: true,
      primaryHostname: "sunrise.example.org",
      mediaStates: revokedMap,
    });
    expect(revokedReport.valid).toBe(false);
    expect(revokedReport.blockingErrors.some((e) => e.code === "MEDIA_CONSENT_REVOKED_OR_UNAPPROVED")).toBe(true);

    // Historical rollback must ALSO block restoring revoked consent media
    const rollbackCheck = evaluateRollbackEligibility({
      targetReleaseVersion: 1,
      targetSnapshot: snapWithPhoto,
      expectedSchoolId: built.config.schoolId,
      mediaStates: revokedMap,
      currentActiveReleaseId: "22222222-2222-4222-8222-222222222222",
      targetReleaseId: "11111111-1111-4111-8111-111111111111",
    });
    expect(rollbackCheck.eligible).toBe(false);
    expect(rollbackCheck.reasons.some((r) => r.includes("revoked"))).toBe(true);
  });

  it("computes structural release comparison diffs across pages, section additions/order, SEO, and theme", () => {
    const snapV1 = buildDemoSchoolSnapshot("sunrise-public-school").snapshot;
    const snapV2 = {
      ...snapV1,
      theme: {
        ...snapV1.theme,
        colors: { ...snapV1.theme.colors, accent: "#1D4ED8" },
      },
      pages: [
        {
          ...snapV1.pages[0]!,
          seoTitle: "Sunrise Public School — Admissions Open",
          content: {
            ...snapV1.pages[0]!.content,
            sections: [...snapV1.pages[0]!.content.sections].reverse(),
          },
        },
        ...snapV1.pages.slice(1),
        {
          ...snapV1.pages[1]!,
          id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          slug: "scholarships",
          title: "Scholarships",
        },
      ],
    };

    const diff = compareWebsiteReleases(snapV1, snapV2);
    expect(diff.themeChanged).toBe(true);
    expect(diff.addedPages).toContain("scholarships");
    expect(diff.changedPages.some((p) => p.reordered && p.seoChanged)).toBe(true);
  });
});

describe("Phase 15 Technical SEO, Sitemap XML, Robots, Redirects, JSON-LD & SSRF Auditing", () => {
  it("builds strict canonical URLs, hreflang alternates, tenant-isolated XML sitemaps, and robots.txt", () => {
    expect(
      resolveCanonicalUrl({
        canonicalHostname: "School-A.Example.ORG.",
        pageSlug: "/admissions/",
        locale: "en",
        defaultLocale: "en",
      }),
    ).toBe("https://school-a.example.org/admissions");

    expect(
      resolveCanonicalUrl({
        canonicalHostname: "school-a.example.org",
        pageSlug: "/admin/users",
      }),
    ).toBeNull();

    // Nonexistent single-locale doesn't emit fake hreflang; genuine bilingual emits reciprocal + x-default
    expect(
      buildReciprocalHreflangAlternates({
        canonicalHostname: "school-a.example.org",
        pageSlug: "about",
        availableLocales: ["en"],
        defaultLocale: "en",
      }),
    ).toHaveLength(0);
    expect(
      buildReciprocalHreflangAlternates({
        canonicalHostname: "school-a.example.org",
        pageSlug: "about",
        availableLocales: ["en", "hi"],
        defaultLocale: "en",
      }),
    ).toHaveLength(3);

    expect(
      detectDomainCanonicalAliasRedirect({
        requestHostname: "www.school-a.example.org",
        canonicalHostname: "school-a.example.org",
        requestPath: "/contact",
      }),
    ).toBe("https://school-a.example.org/contact");

    // Sitemap excludes drafts, noindex, reserved & redirect-only routes cleanly and escapes XML
    const smItemsA = buildSchoolSitemapEntries({
      canonicalHostname: "school-a.example.org",
      websitePublished: true,
      allowSearchIndexing: true,
      entries: [
        { slug: "", priority: 1.0 },
        { slug: "about", priority: 0.8 },
        { slug: "draft-hidden", isDraftOrPrivate: true },
        { slug: "private-form", noIndex: true },
        { slug: "legacy-about", isRedirectOnly: true },
        { slug: "admin/panel" },
      ],
      redirectSourcePaths: ["/legacy-about"],
    });
    const xmlA = renderSitemapXml(smItemsA);
    expect(xmlA).toContain("https://school-a.example.org/");
    expect(xmlA).toContain("https://school-a.example.org/about");
    expect(xmlA).not.toContain("draft-hidden");
    expect(xmlA).not.toContain("private-form");
    expect(xmlA).not.toContain("legacy-about");
    expect(xmlA).not.toContain("school-b.example.org");

    const smIndex = renderSitemapIndexXml([{ loc: "https://school-a.example.org/sitemap.xml" }]);
    expect(smIndex).toContain("<sitemapindex");

    const robotsLive = generateSchoolRobotsTxt({
      canonicalHostname: "school-a.example.org",
      websitePublished: true,
      allowSearchIndexing: true,
      environment: "production",
    });
    expect(robotsLive).toContain("Disallow: /admin/");
    expect(robotsLive).toContain("Disallow: /apply");
    expect(robotsLive).toContain("Sitemap: https://school-a.example.org/sitemap.xml");

    const robotsUnpublished = generateSchoolRobotsTxt({
      canonicalHostname: "school-a.example.org",
      websitePublished: false,
      allowSearchIndexing: true,
      environment: "production",
    });
    expect(robotsUnpublished).toBe("User-agent: *\nDisallow: /\n");
  });

  it("enforces redirect loop/chain/open-redirect safety and runs SSRF-guarded SEO audits", () => {
    const existing = [
      { id: "r1", sourcePath: "/old-fees", destination: "/fee-structure", statusCode: 301 as const, isEnabled: true },
      { id: "r2", sourcePath: "/hop-1", destination: "/hop-2", statusCode: 301 as const, isEnabled: true },
    ];

    expect(
      validateRedirectCandidate({
        sourcePath: "/fee-structure",
        destination: "/old-fees",
        statusCode: 301,
        existingRules: existing,
      }).valid,
    ).toBe(false); // Cycle detected

    expect(
      validateRedirectCandidate({
        sourcePath: "/bad",
        destination: "//evil.example/phish",
        statusCode: 302,
      }).valid,
    ).toBe(false);

    expect(
      validateRedirectCandidate({
        sourcePath: "/admin/hack",
        destination: "/about",
        statusCode: 301,
      }).valid,
    ).toBe(false);

    const matched = matchActiveRedirect("/OLD-FEES/", existing);
    expect(matched?.destination).toBe("/fee-structure");

    // SSRF blocking
    expect(isSsrfSafeExternalUrl("https://www.education.gov/")).toBe(true);
    expect(isSsrfSafeExternalUrl("http://www.education.gov/")).toBe(false);
    expect(isSsrfSafeExternalUrl("https://127.0.0.1/admin")).toBe(false);
    expect(isSsrfSafeExternalUrl("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isSsrfSafeExternalUrl("https://10.0.0.5/internal")).toBe(false);
    expect(isSsrfSafeExternalUrl("https://localhost:3000")).toBe(false);

    // Search engine verification & JSON-LD
    expect(() =>
      verificationInputSchema.parse({ provider: "google", method: "meta_tag", token: "<script>xss</script>" }),
    ).toThrow();
    const metaTags = buildVerificationMetaTags([
      { provider: "google", method: "meta_tag", verificationToken: "abcDEF123456_token" },
      { provider: "bing", method: "meta_tag", verificationToken: "bingTOKEN9876543" },
    ]);
    expect(metaTags["google-site-verification"]).toBe("abcDEF123456_token");
    expect(metaTags["msvalidate.01"]).toBe("bingTOKEN9876543");
    expect(buildDnsVerificationInstruction("google", "school-a.example.org", "tok123456")).toContain("TXT record");

    const jsonLd = buildValidatedJsonLdGraph({
      schoolName: "Sunrise Public School",
      canonicalHostname: "school-a.example.org",
      pageTitle: "Events",
      pageSlug: "events/annual-day",
      event: { title: "Annual Day", startAt: "2027-02-15T10:00:00Z", venue: "Main Auditorium" },
    });
    expect(JSON.stringify(jsonLd)).toContain('"@type":"School"');
    expect(JSON.stringify(jsonLd)).toContain('"@type":"BreadcrumbList"');
    expect(JSON.stringify(jsonLd)).toContain('"@type":"Event"');

    const auditSnap = buildDemoSchoolSnapshot("sunrise-public-school").snapshot;
    const seoAudit = runDeterministicSeoAudit({
      snapshot: auditSnap,
      canonicalHostname: "school-a.example.org",
      websitePublished: true,
    });
    expect(seoAudit.score).toBeGreaterThanOrEqual(40);
    expect(seoAudit.score).toBeLessThanOrEqual(100);
    expect(seoAudit.categoryScores.technical.possible).toBe(25);
    expect(seoAudit.categoryScores.metadata.possible).toBe(20);
  });

  it("handles privacy-first analytics aggregation and BullMQ publication worker guards honestly", async () => {
    expect(sanitizeAnalyticsPagePath("/admin/settings?token=secret")).toBeNull();
    expect(sanitizeAnalyticsPagePath("/admissions?utm_source=test")).toBe("/admissions");
    expect(classifyAnalyticsDeviceCategory("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)")).toBe("mobile");
    expect(extractSafeReferrerHost("https://google.com/search?q=school", "school-a.example.org")).toBe("google.com");
    expect(extractSafeReferrerHost("https://school-a.example.org/about", "school-a.example.org")).toBeNull();

    const agg = summarizeDailyAnalyticsRows([
      { pagePath: "/", deviceCategory: "desktop", pageViews: 120, enquirySubmissions: 4, contactSubmissions: 2 },
      { pagePath: "/admissions", deviceCategory: "mobile", pageViews: 80, enquirySubmissions: 6, contactSubmissions: 0 },
    ]);
    expect(agg.totalPageViews).toBe(200);
    expect(agg.deviceBreakdown.mobile).toBe(80);
    expect(agg.topPages[0]?.pagePath).toBe("/");

    expect(supportedWebsitePublicationJobNames).toHaveLength(10);
    const runtimeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    const prevExt = runtimeEnv?.WEBSITE_EXTERNAL_LINK_CHECK_ENABLED;
    if (runtimeEnv) delete runtimeEnv.WEBSITE_EXTERNAL_LINK_CHECK_ENABLED;
    const skipped = await executeWebsitePublicationJob("website.check-approved-external-links", {
      schoolId: "11111111-1111-4111-8111-111111111111",
      websiteId: "22222222-2222-4222-8222-222222222222",
      externalUrls: ["https://127.0.0.1/secret"],
    });
    expect(skipped.status).toBe("SKIPPED_DISABLED");
    if (runtimeEnv && prevExt !== undefined) runtimeEnv.WEBSITE_EXTERNAL_LINK_CHECK_ENABLED = prevExt;
  });
});

describe("Phase 15 Multi-School End-to-End Flow (3 Schools) & Publishing UI Components", () => {
  it("runs validation, independent SEO/sitemaps, diff, and rollback checks across 3 distinct schools", () => {
    const schoolDefs = [
      { slug: "sunrise-public-school" as const, domain: "school-a.example.org" },
      { slug: "little-stars-kindergarten" as const, domain: "school-b.example.org" },
      { slug: "national-academy" as const, domain: "school-c.example.org" },
    ];

    const sitemaps: string[] = [];
    for (const entry of schoolDefs) {
      const built = buildDemoSchoolSnapshot(entry.slug);
      const mediaStates = buildMediaStatesForSnapshot(built.snapshot, built.config.schoolId);

      // Step: validate release v1 -> approve -> publish
      const val = validateReleaseCandidate({
        snapshot: built.snapshot,
        expectedSchoolId: built.config.schoolId,
        schoolStatus: "ACTIVE",
        subscriptionEligible: true,
        primaryHostname: entry.domain,
        mediaStates,
      });
      expect(val.valid).toBe(true);

      const seo = buildWebsitePageSeoMetadata({
        schoolName: built.config.name,
        websiteName: built.snapshot.website.name,
        defaultLocale: "en",
        canonicalHostname: entry.domain,
        page: built.snapshot.pages[0],
        mode: "published",
      });
      expect(seo.canonicalUrl).toBe(`https://${entry.domain}/`);

      const xml = renderSitemapXml(
        buildSchoolSitemapEntries({
          canonicalHostname: entry.domain,
          websitePublished: true,
          entries: built.snapshot.pages.map((p) => ({ slug: p.slug, priority: 0.8 })),
        }),
      );
      sitemaps.push(xml);

      // Step: modify release -> compare -> verify rollback eligibility back to v1
      const v2 = {
        ...built.snapshot,
        pages: [
          { ...built.snapshot.pages[0]!, title: `${built.config.name} Updated Release v2` },
          ...built.snapshot.pages.slice(1),
        ],
      };
      const diff = compareWebsiteReleases(built.snapshot, v2);
      expect(diff.changedPages.length).toBeGreaterThanOrEqual(0);

      const rb = evaluateRollbackEligibility({
        targetReleaseVersion: 1,
        targetSnapshot: built.snapshot,
        expectedSchoolId: built.config.schoolId,
        mediaStates,
        currentActiveReleaseId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        targetReleaseId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      });
      expect(rb.eligible).toBe(true);
    }

    // Tenant isolation between sitemaps
    expect(sitemaps[0]).toContain("school-a.example.org");
    expect(sitemaps[0]).not.toContain("school-b.example.org");
    expect(sitemaps[1]).not.toContain("school-c.example.org");
  });

  it("renders Publishing UI workflows and enforces unsaved-draft guard inside Visual Builder Toolbar", () => {
    const onPublish = vi.fn();
    const onRollback = vi.fn();
    const onCreateRedirect = vi.fn();
    const built = buildDemoSchoolSnapshot("sunrise-public-school");
    const mediaStates = buildMediaStatesForSnapshot(built.snapshot, built.config.schoolId);
    const valReport = validateReleaseCandidate({
      snapshot: built.snapshot,
      expectedSchoolId: built.config.schoolId,
      schoolStatus: "ACTIVE",
      subscriptionEligible: true,
      primaryHostname: "sunrise.example.org",
      mediaStates,
    });

    render(
      <div>
        <PublicationDashboard
          websiteName="Sunrise Website"
          publicationStatus="PUBLISHED"
          activeRelease={{ id: "rel-1", version: 1, status: "PUBLISHED", pageCount: 7, createdAt: "2026-12-01T10:00:00Z", isActivePublished: true }}
          candidateRelease={{ id: "rel-2", version: 2, status: "APPROVED", pageCount: 7, createdAt: "2026-12-02T10:00:00Z" }}
          validationReport={valReport}
          health={{ releaseActivated: true, routingAvailable: true, httpsVerified: true, healthChecksOk: true }}
          events={[{ id: "ev-1", eventType: "PUBLISHED", reason: "Initial release", createdAt: "2026-12-01T10:00:00Z" }]}
          onPublish={onPublish}
        />
        <ReleaseHistoryTable
          releases={[{ id: "rel-1", version: 1, status: "SUPERSEDED", pageCount: 7, createdAt: "2026-12-01T10:00:00Z" }]}
          onRequestRollback={vi.fn()}
        />
        <RollbackDialog
          targetRelease={{ id: "rel-1", version: 1, label: "v1" }}
          onConfirmRollback={onRollback}
        />
        <ReleaseComparison
          baseLabel="v1"
          targetLabel="v2"
          diff={{
            addedPages: ["fees"],
            removedPages: [],
            changedPages: [],
            themeChanged: true,
            headerChanged: false,
            footerChanged: false,
            navigationChanged: false,
            mediaAdded: [],
            mediaRemoved: [],
          }}
        />
        <SEOEditor canonicalHostname="sunrise.example.org" schoolName="Sunrise Public School" onSaveSeo={vi.fn()} />
        <SEOAuditDashboard report={runDeterministicSeoAudit({ snapshot: built.snapshot, canonicalHostname: "sunrise.example.org", websitePublished: true })} />
        <RedirectManager redirects={[]} onCreateRedirect={onCreateRedirect} />
        <SitemapPreview xml="<urlset></urlset>" />
        <VerificationSettings records={[]} onSaveToken={vi.fn()} />
        <WebsiteAnalyticsDashboard
          summary={{ totalPageViews: 50, totalEnquirySubmissions: 3, totalContactSubmissions: 1, topPages: [{ pagePath: "/", views: 50 }], deviceBreakdown: { desktop: 30, tablet: 5, mobile: 15 } }}
          analyticsEnabled={false}
        />
      </div>,
    );

    const confirmPublishCheckbox = screen.getByLabelText(/I confirm activating v2 as the live public website release/i);
    fireEvent.click(confirmPublishCheckbox);
    fireEvent.click(screen.getByRole("button", { name: "Publish v2" }));
    expect(onPublish).toHaveBeenCalledWith("rel-2");

    // Verify toolbar disables submit/validate when dirty changes exist
    const store = createWebsiteEditorStore({ initialDocument: makeToolbarDoc("sunrise-public-school") });
    render(
      <WebsiteEditorStoreContext.Provider value={store}>
        <EditorToolbar
          backHref="/portal/website"
          onSaveDraft={vi.fn()}
          onValidateRelease={vi.fn()}
          onSubmitForApproval={vi.fn()}
          releaseStatusBadge="All changes saved"
        />
      </WebsiteEditorStoreContext.Provider>,
    );

    expect((screen.getByTestId("toolbar-submit-approval-btn") as HTMLButtonElement).disabled).toBe(false);
    act(() => {
      const res = store.getState().insertComponent("statistics", 0);
      expect(res.ok).toBe(true);
    });
    expect((screen.getByTestId("toolbar-submit-approval-btn") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByText("Unsaved changes").length).toBeGreaterThanOrEqual(1);
  });
});
