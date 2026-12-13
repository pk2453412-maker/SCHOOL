import { Megaphone } from "lucide-react";
import type { WebsiteSectionRenderProps } from "../../types";
import { EmptySection } from "../common/EmptySection";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteLink } from "../common/WebsiteLink";
import { WebsiteSection } from "../common/WebsiteSection";
import type { EventsAndAnnouncementsProps } from "./EventsListSection";

export function AnnouncementsListSection({
  config,
  style,
}: WebsiteSectionRenderProps<EventsAndAnnouncementsProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Notice Board" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No public school announcements are currently published." />
      ) : (
        <div style={{ display: "grid", gap: "0.85rem" }}>
          {items.map((item, idx) => (
            <article
              key={`${item.title}-${idx}`}
              className="ws-card"
              style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}
            >
              <div style={{ display: "grid", gap: "0.35rem", flex: "1 1 320px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8125rem", color: "var(--website-primary, #172554)", fontWeight: 600 }}>
                  <Megaphone aria-hidden="true" size={15} />
                  {item.category ? <span>{item.category}</span> : null}
                  {item.dateLabel ? <span>· {item.dateLabel}</span> : null}
                </div>
                <h3 style={{ fontSize: "1.05rem" }}>{item.title}</h3>
                {item.summary ? <p style={{ margin: 0, fontSize: "0.9375rem" }}>{item.summary}</p> : null}
              </div>
              {item.href ? (
                <WebsiteLink href={item.href} className="ws-btn ws-btn-secondary">
                  Read notice
                </WebsiteLink>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </WebsiteSection>
  );
}
