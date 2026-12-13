// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  allPhase14PageTypes,
  buildDemoSchoolSnapshot,
  getWebsiteComponentDefinition,
  resolvePageTypeFromSlug,
  WebsiteRenderer,
} from "../src";
import { validatePageSections } from "../src/server";

afterEach(() => {
  cleanup();
});

describe("Phase 14 website-builder CMS integration", () => {
  it("includes all 26 Phase 14 public page types and resolves aliases safely", () => {
    expect(allPhase14PageTypes.length).toBeGreaterThanOrEqual(26);
    const expectedSlugs = [
      "",
      "about",
      "principal-message",
      "director-message",
      "management",
      "teachers",
      "academics",
      "curriculum",
      "admissions",
      "apply",
      "fee-structure",
      "facilities",
      "infrastructure",
      "gallery",
      "videos",
      "events",
      "notices",
      "achievements",
      "calendar",
      "downloads",
      "mandatory-disclosure",
      "careers",
      "alumni",
      "contact",
      "privacy-policy",
    ];

    for (const slug of expectedSlugs) {
      expect(resolvePageTypeFromSlug(slug)).toBeDefined();
    }
  });

  it("renders dynamic CMS collections through approved components without altering builder isolation", () => {
    const baseSnapshot = buildDemoSchoolSnapshot("school-a").snapshot;
    const homePage = baseSnapshot.pages[0]!;
    const noticeDef = getWebsiteComponentDefinition("announcements.notice-grid")!;
    const cmsAnnouncementSection = {
      id: "cms-notices-binding-1",
      component: "announcements.notice-grid" as const,
      version: 1,
      enabled: true,
      order: 99,
      dataSource: {
        type: "cms" as const,
        collection: "notices" as const,
        limit: 4,
      },
      props: {
        ...(noticeDef.defaultConfig as Record<string, unknown>),
        heading: "School Circulars",
      },
    };

    const validated = validatePageSections([cmsAnnouncementSection]);
    expect(validated.valid).toBe(true);
    expect(validated.normalizedSections).toHaveLength(1);
    expect(validated.normalizedSections[0]?.dataSource?.collection).toBe("notices");

    const invalidValidation = validatePageSections([
      {
        id: "bad-binding",
        component: "announcements.notice-grid",
        version: 1,
        enabled: true,
        order: 1,
        dataSource: { type: "cms", collection: "private_students_table" } as never,
        props: noticeDef.defaultConfig as Record<string, unknown>,
      },
    ]);
    expect(invalidValidation.valid).toBe(false);
    expect(invalidValidation.diagnostics.some((d) => d.code === "INVALID_CMS_DATASOURCE")).toBe(true);

    const snapshotWithCms = {
      ...baseSnapshot,
      pages: [
        {
          ...homePage,
          content: {
            ...homePage.content,
            sections: [cmsAnnouncementSection],
          },
        },
      ],
    };

    render(
      <WebsiteRenderer
        snapshot={snapshotWithCms}
        schoolName="Sunrise Public School"
        pageSlug=""
        mode="published"
        context={{
          schoolId: "11111111-1111-4111-8111-111111111111",
          websiteId: snapshotWithCms.website.id,
          hostname: "sunrise.example.org",
          canonicalHostname: "sunrise.example.org",
          releaseId: "rel-1",
          locale: "en",
          mode: "published",
        }}
        cmsCollections={{
          notices: [
            {
              id: "n-1",
              title: "Science Olympiad Registration Open",
              summary: "Students from Grades 6 to 10 may submit consent slips.",
              category: "ACADEMICS",
              dateLabel: "2026-12-20",
              href: "/notices/science-olympiad",
            },
          ],
        }}
      />,
    );

    expect(screen.getByText("Science Olympiad Registration Open")).toBeTruthy();
  });
});
