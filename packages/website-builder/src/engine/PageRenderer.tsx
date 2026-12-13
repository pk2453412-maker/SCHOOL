import type { ReactNode } from "react";
import type {
  WebsiteBreakpointMode,
  WebsiteCmsCollectionsData,
  WebsiteMediaMap,
  WebsiteNormalizedTheme,
  WebsitePageSnapshot,
  WebsiteRenderMode,
  WebsiteSchoolPublicInfo,
  WebsiteSectionConfig,
} from "../types";
import { EmptySection } from "../components/common/EmptySection";
import { WebsiteSection } from "../components/common/WebsiteSection";
import { SectionRenderer } from "./SectionRenderer";

export function PageRenderer({
  page,
  theme,
  media,
  school,
  mode,
  activeBreakpoint,
  includeDisabled = false,
  renderSectionWrapper,
  emptyState,
  cmsCollections,
}: {
  page: WebsitePageSnapshot;
  theme: WebsiteNormalizedTheme;
  media: WebsiteMediaMap;
  school: WebsiteSchoolPublicInfo;
  mode: WebsiteRenderMode;
  activeBreakpoint?: WebsiteBreakpointMode;
  includeDisabled?: boolean;
  renderSectionWrapper?: (
    section: WebsiteSectionConfig,
    index: number,
    renderedNode: ReactNode,
  ) => ReactNode;
  emptyState?: ReactNode;
  cmsCollections?: WebsiteCmsCollectionsData;
}) {
  const orderedSections = [...(page.content.sections ?? [])]
    .filter((section) => includeDisabled || section.enabled !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  if (orderedSections.length === 0) {
    if (emptyState) {
      return <>{emptyState}</>;
    }
    return (
      <WebsiteSection>
        <EmptySection
          heading={page.title}
          message="No public content sections are currently configured for this page."
        />
      </WebsiteSection>
    );
  }

  return (
    <>
      {orderedSections.map((section, index) => {
        const rendered = (
          <SectionRenderer
            key={section.id}
            section={section}
            index={index}
            theme={theme}
            media={media}
            school={school}
            mode={mode}
            activeBreakpoint={includeDisabled ? undefined : activeBreakpoint}
            cmsCollections={cmsCollections}
          />
        );
        if (renderSectionWrapper) {
          return renderSectionWrapper(section, index, rendered);
        }
        return rendered;
      })}
    </>
  );
}
