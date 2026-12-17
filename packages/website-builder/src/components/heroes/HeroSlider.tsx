import { resolveWebsiteMediaAsset } from "../../media/media-resolver";
import type { WebsiteSectionRenderProps } from "../../types";
import { WebsiteContainer } from "../common/WebsiteContainer";
import { HeroSliderClient, type ResolvedHeroSlide } from "./HeroSliderClient";

export interface HeroSliderProps {
  heading?: string;
  description?: string;
  autoAdvance?: boolean;
  intervalMs?: number;
  slides?: Array<{
    id?: string;
    eyebrow?: string;
    heading: string;
    description?: string;
    imageAssetId?: string;
    imageAlt?: string;
    primaryLabel?: string;
    primaryHref?: string;
  }>;
}

export function HeroSlider({ config, media, school }: WebsiteSectionRenderProps<HeroSliderProps>) {
  const configuredSlides =
    config.slides && config.slides.length > 0
      ? config.slides
      : [
          {
            id: "default-slide",
            eyebrow: school.schoolName,
            heading: config.heading || `Welcome to ${school.schoolName}`,
            description:
              config.description || "Explore our programs, learning spaces, and student life.",
            primaryLabel: "Explore Academics",
            primaryHref: "/academics",
          },
        ];

  const resolvedSlides: ResolvedHeroSlide[] = configuredSlides.map((slide, idx) => {
    const resolved = resolveWebsiteMediaAsset(media, slide.imageAssetId, {
      variant: "hero",
      fallbackAlt: slide.imageAlt || slide.heading,
    });
    return {
      id: slide.id || `slide-${idx}`,
      eyebrow: slide.eyebrow,
      heading: slide.heading,
      description: slide.description,
      imageUrl: resolved?.url,
      imageAlt: slide.imageAlt || resolved?.alt || slide.heading,
      primaryLabel: slide.primaryLabel,
      primaryHref: slide.primaryHref,
    };
  });

  return (
    <section
      className="ws-hero ws-hero-slider"
      data-component="hero.slider"
      style={{ paddingBlock: "clamp(2rem, 5.5cqi, 4.75rem)", background: "var(--website-surface, #f8fafc)" }}
    >
      <WebsiteContainer width="wide">
        <HeroSliderClient
          slides={resolvedSlides}
          autoAdvance={config.autoAdvance === true}
          intervalMs={config.intervalMs ?? 6000}
        />
      </WebsiteContainer>
    </section>
  );
}
