import {
  Award,
  BookOpen,
  Building2,
  Calendar,
  Compass,
  Globe,
  GraduationCap,
  Heart,
  Library,
  Microscope,
  Music,
  Palette,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";

const ICON_REGISTRY: Record<string, LucideIcon> = {
  award: Award,
  book: BookOpen,
  building: Building2,
  calendar: Calendar,
  compass: Compass,
  globe: Globe,
  graduation: GraduationCap,
  heart: Heart,
  library: Library,
  microscope: Microscope,
  music: Music,
  palette: Palette,
  shield: ShieldCheck,
  sparkles: Sparkles,
  trophy: Trophy,
  users: Users,
};

export function WebsiteIcon({ name, size = 20 }: { name?: string; size?: number }) {
  const Icon = (name && ICON_REGISTRY[name.toLowerCase()]) || Sparkles;
  return <Icon aria-hidden="true" size={size} />;
}

export function IconCard({
  icon,
  title,
  description,
  badge,
}: {
  icon?: string;
  title: string;
  description?: string;
  badge?: string;
}) {
  return (
    <article className="ws-card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
        <span
          style={{
            display: "inline-grid",
            placeItems: "center",
            width: "44px",
            height: "44px",
            borderRadius: "var(--website-radius, 0.5rem)",
            backgroundColor: "var(--website-surface, #f8fafc)",
            border: "1px solid var(--website-border, #cbd5e1)",
            color: "var(--website-primary, #172554)",
          }}
        >
          <WebsiteIcon name={icon} />
        </span>
        {badge ? (
          <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--website-muted, #64748b)" }}>
            {badge}
          </span>
        ) : null}
      </div>
      <h3 style={{ fontSize: "1.125rem" }}>{title}</h3>
      {description ? <p style={{ margin: 0, fontSize: "0.9375rem" }}>{description}</p> : null}
    </article>
  );
}
