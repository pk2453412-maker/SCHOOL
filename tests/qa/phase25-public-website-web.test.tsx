// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildDemoSchoolSnapshot } from "../../packages/website-builder/src";

const state = vi.hoisted(() => ({
  previewValid: true,
  actorKind: "school" as "school" | "platform" | null,
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/components/website-builder/VisualBuilderWorkspace", () => ({
  VisualBuilderWorkspace: ({ backHref }: { backHref: string }) => (
    <div data-testid="builder-workspace">{`builder:${backHref}`}</div>
  ),
}));
vi.mock("@/server/website-preview.service", () => ({
  loadAuthorizedWebsitePreview: async () =>
    state.previewValid
      ? {
          schoolId: "sch-1",
          websiteId: "ws-1",
          pageSlug: "",
          canonicalHostname: "sunrise.arclivo.test",
          snapshot: buildDemoSchoolSnapshot("sunrise-public-school").snapshot,
        }
      : null,
}));
vi.mock("@/server/cms/public-cms.service", () => ({
  loadPublicCmsContextForSchool: async () => ({ collections: {} }),
}));
vi.mock("@/server/website-builder.service", () => {
  class WebsiteBuilderServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    WebsiteBuilderServiceError,
    resolveBuilderActor: async () =>
      state.actorKind ? { kind: state.actorKind, actor: { schoolId: "sch-1" } } : null,
    loadBuilderWorkspaceData: async () => ({
      document: { pages: [] },
      permissions: ["school.website.edit_content"],
      entitlements: {},
      preferences: {},
      savedSections: [],
      checkpoints: [],
      mediaLibrary: [],
    }),
  };
});

import WebsitePreviewPage from "@/app/preview/website/[token]/page";
import { SchoolPortalBuilderView } from "@/features/website-builder/BuilderRouteView";

describe("Phase 25 Web Preview & Builder Route Isolation", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    state.previewValid = true;
    state.actorKind = "school";
  });

  it("renders real Draft Preview WebsiteRenderer with non-indexed banner when token valid, else notFound", async () => {
    render(
      await WebsitePreviewPage({
        params: Promise.resolve({ token: "tok-preview-1" }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(screen.getByText(/Unpublished draft preview/i)).toBeTruthy();
    expect(screen.getByText(/Preview Mode/i)).toBeTruthy();

    state.previewValid = false;
    await expect(
      WebsitePreviewPage({
        params: Promise.resolve({ token: "invalid-tok" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("allows School Builder workspace only for school-context actors and denies non-school actors", async () => {
    render(await SchoolPortalBuilderView({ basePath: "/portal/website" }));
    expect(screen.getByTestId("builder-workspace").textContent).toBe("builder:/portal/website");

    cleanup();
    state.actorKind = "platform";
    render(await SchoolPortalBuilderView({ basePath: "/portal/website" }));
    expect(screen.queryByTestId("builder-workspace")).toBeNull();
  });
});
