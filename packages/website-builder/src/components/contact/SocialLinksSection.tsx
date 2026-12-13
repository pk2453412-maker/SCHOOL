import { Globe } from "lucide-react";
import type { WebsiteSectionRenderProps } from "../../types";
import { EmptySection } from "../common/EmptySection";
import { ResponsiveGrid } from "../common/ResponsiveGrid";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteLink } from "../common/WebsiteLink";
import { WebsiteSection } from "../common/WebsiteSection";

export interface SocialLinksProps {
  heading: string;
  description?: string;
  items?: Array<{
    platform: "facebook" | "instagram" | "youtube" | "linkedin" | "x" | "website";
    label: string;
    href: string;
    handle?: string;
  }>;
}

export function SocialLinksSection({ config, style }: WebsiteSectionRenderProps<SocialLinksProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Connect" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No public social channels are configured for this release." />
      ) : (
        <ResponsiveGrid columns={items.length <= 2 ? 2 : 3}>
          {items.map((item, idx) => (
            <WebsiteLink
              key={`${item.platform}-${idx}`}
              href={item.href}
              openInNewTab
              className="ws-card"
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <Globe aria-hidden="true" size={20} style={{ color: "var(--website-primary, #172554)" }} />
                <div>
                  <strong style={{ display: "block", fontSize: "1rem", color: "var(--website-heading, #101828)" }}>
                    {item.label}
                  </strong>
                  <span style={{ fontSize: "0.85rem", color: "var(--website-muted, #64748b)" }}>
                    {item.handle || item.platform}
                  </span>
                </div>
              </div>
            </WebsiteLink>
          ))}
        </ResponsiveGrid>
      )}
    </WebsiteSection>
  );
}
