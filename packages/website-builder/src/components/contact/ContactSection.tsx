import { Clock, Mail, MapPin, Phone } from "lucide-react";
import type { WebsiteSectionRenderProps } from "../../types";
import { ResponsiveGrid } from "../common/ResponsiveGrid";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export interface ContactSectionProps {
  heading: string;
  description?: string;
  address?: string;
  phone?: string;
  email?: string;
  officeHours?: string;
  admissionsEmail?: string;
  mapNote?: string;
}

export function ContactSection({ config, style, school }: WebsiteSectionRenderProps<ContactSectionProps>) {
  const address = config.address || school.address || "Campus address is not published yet.";
  const phone = config.phone || school.phone || "Phone contact is not published yet.";
  const email = config.email || school.email || "Email contact is not published yet.";
  const officeHours = config.officeHours || school.officeHours || "Office hours are not published yet.";

  const entries = [
    { icon: MapPin, label: "Campus Address", value: address },
    { icon: Phone, label: "Phone", value: phone },
    { icon: Mail, label: "Email", value: email },
    { icon: Clock, label: "Office Hours", value: officeHours },
  ];

  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Reach Out" heading={config.heading} description={config.description} />
      <ResponsiveGrid columns={2}>
        {entries.map(({ icon: Icon, label, value }) => (
          <div key={label} className="ws-card" style={{ display: "flex", gap: "0.9rem", alignItems: "flex-start" }}>
            <span
              style={{
                display: "inline-grid",
                placeItems: "center",
                width: "40px",
                height: "40px",
                borderRadius: "var(--website-radius, 0.5rem)",
                background: "var(--website-surface, #f8fafc)",
                border: "1px solid var(--website-border, #cbd5e1)",
                color: "var(--website-primary, #172554)",
                flexShrink: 0,
              }}
            >
              <Icon aria-hidden="true" size={18} />
            </span>
            <div>
              <strong style={{ display: "block", fontSize: "0.95rem", marginBottom: "0.25rem" }}>{label}</strong>
              <p style={{ margin: 0, fontSize: "0.9375rem" }}>{value}</p>
            </div>
          </div>
        ))}
      </ResponsiveGrid>
      {config.admissionsEmail || config.mapNote ? (
        <div className="ws-card" style={{ marginTop: "1.25rem", display: "grid", gap: "0.35rem" }}>
          {config.admissionsEmail ? (
            <p style={{ margin: 0, fontSize: "0.9375rem" }}>
              <strong>Admissions Desk:</strong> {config.admissionsEmail}
            </p>
          ) : null}
          {config.mapNote ? (
            <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--website-muted, #64748b)" }}>{config.mapNote}</p>
          ) : null}
        </div>
      ) : null}
    </WebsiteSection>
  );
}
