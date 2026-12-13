import { ContentCard } from "../common/ContentCard";

export interface TimelineStep {
  label?: string;
  title: string;
  description?: string;
  meta?: string;
}

export function Timeline({
  steps,
  orientation = "vertical",
}: {
  steps: readonly TimelineStep[];
  orientation?: "vertical" | "grid";
}) {
  if (steps.length === 0) return null;

  if (orientation === "grid") {
    return (
      <ol
        className="ws-grid ws-grid-3"
        style={{ listStyle: "none", margin: 0, padding: 0 }}
      >
        {steps.map((step, index) => (
          <li key={`${step.title}-${index}`}>
            <ContentCard style={{ height: "100%", display: "grid", gap: "0.45rem", alignContent: "start" }}>
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  color: "var(--website-primary)",
                }}
              >
                {step.label || `Step ${index + 1}`}
              </span>
              <h3 style={{ fontSize: "1.1rem" }}>{step.title}</h3>
              {step.description ? (
                <p style={{ margin: 0, color: "var(--website-muted)" }}>{step.description}</p>
              ) : null}
              {step.meta ? (
                <span style={{ fontSize: "0.8125rem", opacity: 0.8 }}>{step.meta}</span>
              ) : null}
            </ContentCard>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <ol
      style={{
        listStyle: "none",
        margin: 0,
        padding: 0,
        display: "grid",
        gap: "1rem",
        borderLeft: "2px solid var(--website-primary)",
        paddingLeft: "1.25rem",
      }}
    >
      {steps.map((step, index) => (
        <li key={`${step.title}-${index}`} style={{ position: "relative" }}>
          <ContentCard>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.5rem" }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--website-primary)" }}>
                {step.label || `Phase ${index + 1}`}
              </span>
              {step.meta ? <span style={{ fontSize: "0.8125rem", color: "var(--website-muted)" }}>{step.meta}</span> : null}
            </div>
            <h3 style={{ fontSize: "1.15rem", marginTop: "0.3rem" }}>{step.title}</h3>
            {step.description ? (
              <p style={{ margin: "0.45rem 0 0", color: "var(--website-muted)" }}>{step.description}</p>
            ) : null}
          </ContentCard>
        </li>
      ))}
    </ol>
  );
}
