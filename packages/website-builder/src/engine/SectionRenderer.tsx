import { createElement } from "react";
import { resolveSectionConfigWithCms } from "./cms-binding";
import { resolveSectionStyle } from "../layouts/layout-engine";
import { migrateSectionEnvelope } from "../migrations/component-migrations";
import {
  getRegisteredSectionComponent,
  getWebsiteComponentDefinition,
} from "../registry/component-registry";
import type {
  WebsiteBreakpointMode,
  WebsiteCmsCollectionsData,
  WebsiteMediaMap,
  WebsiteNormalizedTheme,
  WebsiteRenderMode,
  WebsiteSchoolPublicInfo,
  WebsiteSectionConfig,
} from "../types";
import { EmptySection } from "../components/common/EmptySection";
import { MotionReveal } from "../components/common/MotionReveal";
import { SectionErrorBoundary } from "../components/common/SectionErrorBoundary";
import { WebsiteSection } from "../components/common/WebsiteSection";

export function SectionRenderer({
  section,
  index,
  theme,
  media,
  school,
  mode,
  activeBreakpoint,
  cmsCollections,
}: {
  section: WebsiteSectionConfig;
  index: number;
  theme: WebsiteNormalizedTheme;
  media: WebsiteMediaMap;
  school: WebsiteSchoolPublicInfo;
  mode: WebsiteRenderMode;
  activeBreakpoint?: WebsiteBreakpointMode;
  cmsCollections?: WebsiteCmsCollectionsData;
}) {
  if (section.enabled === false) {
    return null;
  }

  const normalized = migrateSectionEnvelope(section);
  const definition = getWebsiteComponentDefinition(normalized.componentKey);
  const Component = getRegisteredSectionComponent(normalized.componentKey);
  const resolvedStyle = resolveSectionStyle(section.style, theme, index, activeBreakpoint);
  const hiddenForBreakpoint =
    (activeBreakpoint === "mobile" &&
      (section.style?.hideOnMobile || section.style?.responsiveOverrides?.mobile?.hidden)) ||
    (activeBreakpoint === "tablet" &&
      (section.style?.hideOnTablet || section.style?.responsiveOverrides?.tablet?.hidden)) ||
    (activeBreakpoint === "desktop" &&
      (section.style?.hideOnDesktop || section.style?.responsiveOverrides?.desktop?.hidden));

  if (hiddenForBreakpoint) {
    return null;
  }

  if (!definition || !Component) {
    if (mode === "preview") {
      return (
        <WebsiteSection style={resolvedStyle}>
          <EmptySection
            heading="Unsupported section component"
            message={`The component "${normalized.componentKey}" is not in the approved component registry.`}
          />
        </WebsiteSection>
      );
    }
    return null;
  }

  const effectiveProps = resolveSectionConfigWithCms(
    normalized.componentKey,
    normalized.props,
    section.dataSource,
    cmsCollections,
  );
  const parsedConfig = definition.configSchema.safeParse(effectiveProps);
  if (!parsedConfig.success) {
    if (mode === "preview") {
      return (
        <WebsiteSection style={resolvedStyle}>
          <EmptySection
            heading={`${definition.displayName} configuration requires attention`}
            message="Some section properties failed schema validation and were omitted for safety."
          />
        </WebsiteSection>
      );
    }
    return null;
  }

  const isHero = normalized.componentKey.startsWith("hero.");
  const rendered = createElement(
    Component,
    {
      sectionId: normalized.id,
      componentKey: normalized.componentKey,
      version: normalized.version,
      config: parsedConfig.data as Record<string, unknown>,
      style: resolvedStyle,
      theme,
      media,
      school,
      mode,
      activeBreakpoint,
    },
  );

  return (
    <SectionErrorBoundary sectionId={normalized.id} componentKey={normalized.componentKey}>
      {isHero || resolvedStyle.animation === "none" ? (
        rendered
      ) : (
        <MotionReveal
          preset={resolvedStyle.animation}
          duration={resolvedStyle.animationDuration}
          delay={resolvedStyle.animationDelay}
        >
          {rendered}
        </MotionReveal>
      )}
    </SectionErrorBoundary>
  );
}
