import type { ReactNode } from "react";
import { WebsiteFooter } from "../components/footers/WebsiteFooter";
import { WebsiteHeader } from "../components/headers/WebsiteHeader";
import { resolvePublicNavigation } from "../navigation/navigation-engine";
import type { ReleaseSnapshot } from "../schemas/page.schema";
import { compileThemeCssVariables, normalizeWebsiteTheme } from "../themes/theme-compiler";
import type {
  WebsiteBreakpointMode,
  WebsiteCmsCollectionsData,
  WebsiteMediaMap,
  WebsiteRenderContext,
  WebsiteRenderMode,
  WebsiteSchoolPublicInfo,
  WebsiteSectionConfig,
} from "../types";
import { normalizePageSlug } from "../utils/safety";
import { LayoutRenderer } from "./LayoutRenderer";
import { PageRenderer } from "./PageRenderer";

export interface WebsiteRendererProps {
  snapshot: ReleaseSnapshot;
  schoolName: string;
  pageSlug: string;
  mode?: WebsiteRenderMode;
  media?: WebsiteMediaMap;
  context?: WebsiteRenderContext;
  activeBreakpoint?: WebsiteBreakpointMode;
  includeDisabledSections?: boolean;
  renderSectionWrapper?: (
    section: WebsiteSectionConfig,
    index: number,
    renderedNode: ReactNode,
  ) => ReactNode;
  emptyState?: ReactNode;
  cmsCollections?: WebsiteCmsCollectionsData;
  mainLandmark?: boolean;
}

export function WebsiteRenderer({
  snapshot,
  schoolName,
  pageSlug,
  mode = "published",
  media,
  context,
  activeBreakpoint,
  includeDisabledSections = false,
  renderSectionWrapper,
  emptyState,
  cmsCollections,
  mainLandmark = true,
}: WebsiteRendererProps) {
  const requestedSlug = normalizePageSlug(pageSlug).slug;
  const page =
    snapshot.pages.find((candidate) => {
      const candidateSlug = normalizePageSlug(candidate.slug).slug;
      if (requestedSlug === "") {
        return candidate.kind === "HOME" || candidateSlug === "";
      }
      return candidateSlug === requestedSlug;
    }) ?? null;

  if (!page) {
    return null;
  }

  const normalizedTheme = normalizeWebsiteTheme(snapshot.theme);
  const themeVariables = compileThemeCssVariables(normalizedTheme);
  const effectiveMedia: WebsiteMediaMap = {
    ...(snapshot.media ?? {}),
    ...(media ?? {}),
  };

  const resolvedSchool: WebsiteSchoolPublicInfo = {
    schoolName: snapshot.school?.schoolName || snapshot.website.name || schoolName,
    tagline: snapshot.school?.tagline,
    logoAssetId: snapshot.header.config.logoAssetId ?? snapshot.school?.logoAssetId ?? null,
    faviconAssetId: snapshot.school?.faviconAssetId ?? null,
    email: snapshot.school?.email ?? snapshot.footer.config.email ?? null,
    phone: snapshot.school?.phone ?? snapshot.footer.config.phone ?? null,
    address: snapshot.school?.address ?? snapshot.footer.config.address ?? null,
    officeHours: snapshot.school?.officeHours ?? snapshot.footer.config.officeHours ?? null,
    portalLoginHref: snapshot.school?.portalLoginHref ?? "/login",
  };

  const publishedSlugs =
    mode === "published"
      ? new Set(snapshot.pages.map((p) => normalizePageSlug(p.slug).slug))
      : undefined;

  const mainNav = resolvePublicNavigation(snapshot.navigation, {
    currentPageSlug: requestedSlug,
    publishedPageSlugs: publishedSlugs,
  });

  const footerNav = resolvePublicNavigation(
    snapshot.footerNavigation && snapshot.footerNavigation.length > 0
      ? snapshot.footerNavigation
      : snapshot.navigation,
    {
      currentPageSlug: requestedSlug,
      publishedPageSlugs: publishedSlugs,
    },
  );

  return (
    <div
      className="school-public-site"
      style={themeVariables}
      lang={context?.locale ?? snapshot.website.defaultLocale ?? "en"}
      data-template={snapshot.website.templateKey}
      data-render-mode={mode}
      data-button-style={normalizedTheme.appearance.buttonStyle}
      data-card-style={normalizedTheme.appearance.cardStyle}
      data-animation={normalizedTheme.appearance.animation}
    >
      <a className="ws-skip-link" href="#website-main">
        Skip to main content
      </a>

      <WebsiteHeader
        variant={snapshot.header.variant}
        config={snapshot.header.config}
        school={resolvedSchool}
        navigation={mainNav}
        media={effectiveMedia}
      />

      <LayoutRenderer
        layout={page.layout ?? "standard"}
        pageTitle={page.title}
        navigation={mainNav}
        school={resolvedSchool}
        mainLandmark={mainLandmark}
      >
        <PageRenderer
          page={page}
          theme={normalizedTheme}
          media={effectiveMedia}
          school={resolvedSchool}
          mode={mode}
          activeBreakpoint={activeBreakpoint}
          includeDisabled={includeDisabledSections}
          renderSectionWrapper={renderSectionWrapper}
          emptyState={emptyState}
          cmsCollections={cmsCollections}
        />
      </LayoutRenderer>

      <WebsiteFooter
        variant={snapshot.footer.variant}
        config={snapshot.footer.config}
        school={resolvedSchool}
        navigation={footerNav}
        media={effectiveMedia}
      />
    </div>
  );
}
