"use client";

import { useState } from "react";
import { buildDemoSchoolSnapshot, demoSchoolConfigs } from "@arclivo/website-builder";
import type { WebsiteEditorDocument } from "@arclivo/website-builder/editor";
import { VisualBuilderWorkspace } from "@/components/website-builder/VisualBuilderWorkspace";

function buildDemoEditorDocument(slug: string): WebsiteEditorDocument {
  const { config, snapshot } = buildDemoSchoolSnapshot(slug);
  return {
    websiteId: snapshot.website.id,
    schoolId: config.schoolId,
    schoolName: `${config.name} (Demo Fixture)`,
    websiteName: snapshot.website.name,
    defaultLocale: snapshot.website.defaultLocale,
    draftVersion: 1,
    templateKey: snapshot.website.templateKey as WebsiteEditorDocument["templateKey"],
    templateVersion: snapshot.website.templateVersion,
    theme: snapshot.theme,
    header: snapshot.header,
    footer: snapshot.footer,
    navigation: snapshot.navigation,
    secondaryNavigation: snapshot.secondaryNavigation,
    footerNavigation: snapshot.footerNavigation,
    pages: snapshot.pages.map((p) => ({
      ...p,
      draftVersion: 1,
      status: "DRAFT",
      archivedAt: null,
    })),
    media: snapshot.media ?? {},
    schoolInfo: snapshot.school ?? { schoolName: config.name, portalLoginHref: "/login" },
    publishedReleaseId: null,
    publishedAt: null,
    lastSavedAt: new Date().toISOString(),
  };
}

export function DevEditorPlaygroundClient() {
  const [selectedSlug, setSelectedSlug] = useState<string>(demoSchoolConfigs[0]!.slug);
  const initialDocument = buildDemoEditorDocument(selectedSlug);
  const storageKey = `arclivo-dev-builder-demo:${selectedSlug}`;

  const handleResetDemo = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(storageKey);
      window.location.reload();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300/70 bg-amber-50/70 px-4 py-2 text-xs text-amber-950">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold uppercase tracking-wide">
            Development Playground · Fictional Demo Fixtures Only
          </span>
          <label className="flex items-center gap-2">
            <span>Demo School:</span>
            <select
              aria-label="Select demo school fixture"
              className="rounded border border-amber-300 bg-white px-2 py-1 text-xs font-medium"
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
            >
              {demoSchoolConfigs.map((cfg) => (
                <option key={cfg.slug} value={cfg.slug}>
                  {cfg.name} ({cfg.templateKey})
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          onClick={handleResetDemo}
          className="rounded border border-amber-400 bg-white px-2.5 py-1 font-medium hover:bg-amber-100"
        >
          Reset Demo Draft
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <VisualBuilderWorkspace
          key={selectedSlug}
          initialDocument={initialDocument}
          backHref="/dev/website-builder"
          isDevPlayground={true}
          playgroundStorageKey={storageKey}
          allowPlatformSavedSections={true}
        />
      </div>
    </div>
  );
}
