import type { WebsiteSectionRenderProps } from "../../types";
import { EmptySection } from "../common/EmptySection";
import { FeatureGrid } from "../common/FeatureGrid";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export interface TestimonialsProps {
  heading: string;
  description?: string;
  items?: Array<{
    quote: string;
    author: string;
    role?: string;
  }>;
}

export function TestimonialsSection({ config, style }: WebsiteSectionRenderProps<TestimonialsProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Community Voices" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No community testimonials are configured for this release." />
      ) : (
        <FeatureGrid columns={items.length === 2 ? 2 : 3}>
          {items.map((item, idx) => (
            <blockquote
              key={`${item.author}-${idx}`}
              className="ws-card"
              style={{ margin: 0, display: "flex", flexDirection: "column", gap: "1rem" }}
            >
              <p style={{ margin: 0, fontSize: "0.975rem", fontStyle: "italic" }}>
                &ldquo;{item.quote}&rdquo;
              </p>
              <footer style={{ marginTop: "auto" }}>
                <strong style={{ display: "block", fontSize: "0.95rem", color: "var(--website-heading, #101828)" }}>
                  {item.author}
                </strong>
                {item.role ? (
                  <span style={{ fontSize: "0.85rem", color: "var(--website-muted, #64748b)" }}>{item.role}</span>
                ) : null}
              </footer>
            </blockquote>
          ))}
        </FeatureGrid>
      )}
    </WebsiteSection>
  );
}
