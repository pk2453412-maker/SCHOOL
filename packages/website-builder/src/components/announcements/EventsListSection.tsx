import { Calendar, MapPin } from "lucide-react";
import type { WebsiteSectionRenderProps } from "../../types";
import { EmptySection } from "../common/EmptySection";
import { FeatureGrid } from "../common/FeatureGrid";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteLink } from "../common/WebsiteLink";
import { WebsiteSection } from "../common/WebsiteSection";

export interface EventsAndAnnouncementsProps {
  heading: string;
  description?: string;
  items?: Array<{
    title: string;
    dateLabel?: string;
    category?: string;
    summary?: string;
    location?: string;
    href?: string;
  }>;
}

export function EventsListSection({ config, style }: WebsiteSectionRenderProps<EventsAndAnnouncementsProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="School Calendar" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No upcoming public events are published right now." />
      ) : (
        <FeatureGrid columns={items.length === 2 ? 2 : 3}>
          {items.map((item, idx) => (
            <article key={`${item.title}-${idx}`} className="ws-card" style={{ display: "grid", gap: "0.65rem" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", alignItems: "center", fontSize: "0.8125rem", color: "var(--website-primary, #172554)", fontWeight: 600 }}>
                {item.dateLabel ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <Calendar aria-hidden="true" size={14} /> {item.dateLabel}
                  </span>
                ) : null}
                {item.category ? <span>· {item.category}</span> : null}
              </div>
              <h3 style={{ fontSize: "1.1rem" }}>{item.title}</h3>
              {item.summary ? <p style={{ margin: 0, fontSize: "0.9375rem" }}>{item.summary}</p> : null}
              {item.location ? (
                <p style={{ margin: 0, display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.85rem", color: "var(--website-muted, #64748b)" }}>
                  <MapPin aria-hidden="true" size={14} /> {item.location}
                </p>
              ) : null}
              {item.href ? (
                <div>
                  <WebsiteLink href={item.href} className="ws-nav-link">
                    Event details →
                  </WebsiteLink>
                </div>
              ) : null}
            </article>
          ))}
        </FeatureGrid>
      )}
    </WebsiteSection>
  );
}
