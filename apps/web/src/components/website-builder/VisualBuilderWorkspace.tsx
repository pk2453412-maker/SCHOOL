"use client";

import "@arclivo/website-builder/styles.css";
import "@arclivo/website-builder/editor-styles.css";

import { useState } from "react";
import {
  WebsiteBuilderShell,
  WebsiteEditorExternalContext,
  type DraftSaveResult,
  type EditorCheckpointRecord,
  type EditorEntitlementContext,
  type EditorMediaAssetRecord,
  type EditorPermissions,
  type EditorSavedSectionRecord,
  type EditorUiPreferences,
  type WebsiteBuilderAdapterCallbacks,
  type WebsiteEditorDocument,
  type WebsiteEditorPageDocument,
} from "@arclivo/website-builder/editor";
import {
  buildTemplatePagesForWebsite,
  getWebsiteTemplate,
  websiteTemplateRegistry,
  type PageLayoutKey,
  type WebsiteCmsCollectionsData,
  type WebsitePageType,
  type WebsiteTemplateKey,
} from "@arclivo/website-builder";

async function readApiResponse<T>(res: Response): Promise<{ ok: boolean; status: number; data?: T; error?: { code: string; message: string; conflict?: DraftSaveResult["conflict"] } }> {
  const json = (await res.json().catch(() => ({}))) as {
    data?: T;
    error?: { code: string; message: string; conflict?: DraftSaveResult["conflict"] };
  };
  return { ok: res.ok, status: res.status, data: json.data, error: json.error };
}

export function VisualBuilderWorkspace({
  initialDocument,
  initialPageId,
  permissions,
  entitlements,
  preferences,
  savedSections,
  checkpoints,
  mediaLibrary,
  allowPlatformSavedSections = false,
  backHref,
  isDevPlayground = false,
  playgroundStorageKey,
  cmsCollections,
  cmsPortalBasePath,
  initialSectionId = null,
  previewHref,
}: {
  initialDocument: WebsiteEditorDocument;
  initialPageId?: string;
  permissions?: Partial<EditorPermissions>;
  entitlements?: Partial<EditorEntitlementContext>;
  preferences?: Partial<EditorUiPreferences>;
  savedSections?: EditorSavedSectionRecord[];
  checkpoints?: EditorCheckpointRecord[];
  mediaLibrary?: EditorMediaAssetRecord[];
  allowPlatformSavedSections?: boolean;
  backHref: string;
  isDevPlayground?: boolean;
  playgroundStorageKey?: string;
  cmsCollections?: WebsiteCmsCollectionsData;
  cmsPortalBasePath?: string;
  initialSectionId?: string | null;
  previewHref?: string;
}) {
  const [hydratedDoc] = useState<WebsiteEditorDocument>(() => {
    if (isDevPlayground && playgroundStorageKey && typeof window !== "undefined") {
      try {
        const stored = window.localStorage.getItem(playgroundStorageKey);
        if (stored) {
          return JSON.parse(stored) as WebsiteEditorDocument;
        }
      } catch {
        // Ignore corrupt local playground state and load fresh seed
      }
    }
    return initialDocument;
  });

  const callbacks: WebsiteBuilderAdapterCallbacks = isDevPlayground
    ? {
        onSaveDraft: async (doc) => {
          const nextDoc: WebsiteEditorDocument = {
            ...doc,
            draftVersion: doc.draftVersion + 1,
            lastSavedAt: new Date().toISOString(),
          };
          if (playgroundStorageKey && typeof window !== "undefined") {
            window.localStorage.setItem(playgroundStorageKey, JSON.stringify(nextDoc));
          }
          return {
            ok: true,
            draftVersion: nextDoc.draftVersion,
            pageDraftVersion: 1,
            savedAt: nextDoc.lastSavedAt ?? new Date().toISOString(),
          };
        },
        onReloadLatestDraft: async () => hydratedDoc,
        onApplyTemplate: async ({ templateKey }) => {
          const tpl = getWebsiteTemplate(templateKey) ?? websiteTemplateRegistry[0]!;
          const nextPages: WebsiteEditorPageDocument[] = buildTemplatePagesForWebsite(
            tpl.key,
            hydratedDoc.schoolName,
          ).map((bp, idx) => ({
            id: hydratedDoc.pages[idx]?.id ?? `${hydratedDoc.websiteId}-${idx}`,
            slug: bp.slug,
            title: bp.title,
            kind: bp.kind,
            pageType: bp.pageType,
            layout: bp.layout,
            draftVersion: 1,
            status: "DRAFT",
            seoTitle: `${bp.title} — ${hydratedDoc.schoolName}`,
            seoDescription: bp.seoDescription,
            content: { version: 1, sections: bp.sections },
          }));
          if (playgroundStorageKey && typeof window !== "undefined") {
            window.localStorage.setItem(
              playgroundStorageKey,
              JSON.stringify({
                ...hydratedDoc,
                templateKey: tpl.key,
                theme: tpl.theme,
                header: { variant: tpl.headerVariant, config: tpl.headerConfig },
                footer: { variant: tpl.footerVariant, config: tpl.footerConfig },
                navigation: tpl.navigation,
                pages: nextPages,
              }),
            );
            window.location.reload();
          }
        },
      }
    : {
        onSaveDraft: async (doc, activePageId) => {
          const activePage =
            doc.pages.find((p) => p.id === activePageId) ?? doc.pages[0];
          if (!activePage) {
            return { ok: false, error: "No active page found." };
          }
          const res = await fetch(`/api/v1/website-builder/websites/${doc.websiteId}/draft`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              expectedDraftVersion: doc.draftVersion,
              activePageId: activePage.id,
              expectedPageDraftVersion: activePage.draftVersion,
              page: {
                title: activePage.title,
                slug: activePage.slug,
                layout: activePage.layout,
                seoTitle: activePage.seoTitle,
                seoDescription: activePage.seoDescription,
                content: activePage.content,
              },
              theme: doc.theme,
              header: doc.header,
              footer: doc.footer,
              navigation: doc.navigation,
            }),
          });
          const payload = await readApiResponse<{
            draftVersion: number;
            pageDraftVersion: number;
            savedAt: string;
          }>(res);
          if (payload.status === 409 && payload.error?.conflict) {
            return { ok: false, conflict: payload.error.conflict };
          }
          if (!payload.ok || !payload.data) {
            return {
              ok: false,
              error: payload.error?.message ?? "Failed to save draft changes.",
            };
          }
          return { ok: true, ...payload.data };
        },
        onReloadLatestDraft: async () => {
          const res = await fetch(
            `/api/v1/website-builder/websites/${initialDocument.websiteId}/draft`,
          );
          const payload = await readApiResponse<{ document: WebsiteEditorDocument }>(res);
          if (!payload.ok || !payload.data) {
            throw new Error(payload.error?.message ?? "Could not reload latest draft.");
          }
          return payload.data.document;
        },
        onCreatePage: async (body: {
          title: string;
          slug: string;
          pageType: WebsitePageType;
          layout: PageLayoutKey;
        }) => {
          const res = await fetch(
            `/api/v1/website-builder/websites/${initialDocument.websiteId}/pages`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            },
          );
          const payload = await readApiResponse<WebsiteEditorPageDocument>(res);
          if (!payload.ok || !payload.data) {
            throw new Error(payload.error?.message ?? "Failed to create page.");
          }
          return payload.data;
        },
        onDuplicatePage: async (pageId: string) => {
          const res = await fetch(`/api/v1/website-builder/pages/${pageId}/duplicate`, {
            method: "POST",
          });
          const payload = await readApiResponse<WebsiteEditorPageDocument>(res);
          if (!payload.ok || !payload.data) {
            throw new Error(payload.error?.message ?? "Failed to duplicate page.");
          }
          return payload.data;
        },
        onArchivePage: async (pageId: string) => {
          const res = await fetch(`/api/v1/website-builder/pages/${pageId}/archive`, {
            method: "POST",
          });
          const payload = await readApiResponse<{ archived: boolean }>(res);
          return Boolean(payload.ok && payload.data?.archived);
        },
        onApplyTemplate: async (body: {
          templateKey: WebsiteTemplateKey;
          preserveCustomText: boolean;
        }) => {
          const res = await fetch(
            `/api/v1/website-builder/websites/${initialDocument.websiteId}/apply-template`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            },
          );
          const payload = await readApiResponse<WebsiteEditorDocument>(res);
          if (!payload.ok) {
            throw new Error(payload.error?.message ?? "Failed to apply template.");
          }
          if (typeof window !== "undefined") {
            window.location.reload();
          }
        },
        onCreateCheckpoint: async (reason: string) => {
          await fetch(
            `/api/v1/website-builder/websites/${initialDocument.websiteId}/checkpoints`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reason }),
            },
          );
        },
        onUploadMedia: async (file, category, altText) => {
          const categoryMap: Record<string, string> = {
            HERO: "banners",
            CAMPUS: "gallery",
            LOGO: "branding",
            STAFF: "gallery",
            GENERAL: "website",
          };
          const mappedCategory = categoryMap[category.toUpperCase()] ?? "website";
          const form = new FormData();
          form.set("file", file);
          form.set("category", mappedCategory);
          form.set("altText", altText || file.name);
          form.set("approvedForPublic", "true");
          form.set("consentStatus", "NOT_REQUIRED");
          const res = await fetch("/api/v1/school/website/media", {
            method: "POST",
            body: form,
          });
          const payload = await readApiResponse<{
            assetId: string;
            filename: string;
            mimeType: string;
            sizeBytes: string | number;
            approvedForPublic: boolean;
            altText: string;
            publicUrl: string;
          }>(res);
          if (!payload.ok || !payload.data) {
            throw new Error(payload.error?.message ?? "Upload failed.");
          }
          const d = payload.data;
          return {
            assetId: d.assetId,
            url: d.publicUrl,
            filename: d.filename,
            category: mappedCategory,
            mimeType: d.mimeType,
            sizeBytes: Number(d.sizeBytes || 0),
            alt: d.altText || altText || d.filename,
            isPublic: true,
            approvedForPublic: d.approvedForPublic,
          };
        },
        onSaveSavedSection: async (body) => {
          const res = await fetch("/api/v1/website-builder/saved-sections", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              websiteId: initialDocument.websiteId,
              ...body,
            }),
          });
          const payload = await readApiResponse<EditorSavedSectionRecord>(res);
          if (!payload.ok || !payload.data) {
            throw new Error(payload.error?.message ?? "Could not save reusable section.");
          }
          return payload.data;
        },
        onDeleteSavedSection: async (savedSectionId) => {
          await fetch(
            `/api/v1/website-builder/saved-sections/${savedSectionId}?websiteId=${initialDocument.websiteId}`,
            { method: "DELETE" },
          );
        },
        onSavePreferences: async (prefs) => {
          await fetch("/api/v1/website-builder/preferences", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(prefs),
          });
        },
        publishingHref: backHref.startsWith("/admin/websites")
          ? `/admin/websites/${initialDocument.websiteId}/publishing`
          : backHref.startsWith("/portal/website")
            ? "/portal/website/publishing"
            : "/website/publishing",
        versionsHref: backHref.startsWith("/admin/websites")
          ? `/admin/websites/${initialDocument.websiteId}/versions`
          : backHref.startsWith("/portal/website")
            ? "/portal/website/versions"
            : "/website/versions",
        releaseStatusBadge: "All changes saved",
        onValidateRelease: async () => {
          await fetch(`/api/v1/websites/${initialDocument.websiteId}/validate`, { method: "POST" });
        },
        onSubmitForApproval: async () => {
          const created = await fetch(`/api/v1/websites/${initialDocument.websiteId}/releases`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ changeSummary: "Submitted from Visual Builder" }),
          });
          const body = (await created.json().catch(() => ({}))) as { data?: { id?: string } };
          if (created.ok && body.data?.id) {
            await fetch(`/api/v1/websites/${initialDocument.websiteId}/releases/${body.data.id}/submit-review`, {
              method: "POST",
            });
          }
        },
      };

  return (
    <WebsiteEditorExternalContext.Provider
      value={{
        cmsCollections,
        cmsPortalBasePath,
        initialSectionId,
        previewHref,
        siteDisplayName: hydratedDoc.websiteName || hydratedDoc.schoolName,
      }}
    >
      <WebsiteBuilderShell
        initialDocument={hydratedDoc}
        initialPageId={initialPageId}
        permissions={permissions}
        entitlements={entitlements}
        preferences={{
          theme: "light",
          ...preferences,
          editorMode: preferences?.editorMode ?? "easy",
        }}
        savedSections={savedSections}
        checkpoints={checkpoints}
        mediaLibrary={mediaLibrary}
        allowPlatformSavedSections={allowPlatformSavedSections}
        backHref={backHref}
        callbacks={callbacks}
      />
    </WebsiteEditorExternalContext.Provider>
  );
}
