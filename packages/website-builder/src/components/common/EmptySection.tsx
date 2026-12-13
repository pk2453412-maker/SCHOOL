export function EmptySection({
  heading,
  message = "This section is not configured for public display yet.",
}: {
  heading?: string;
  message?: string;
}) {
  return (
    <div
      className="ws-card"
      style={{
        textAlign: "center",
        padding: "2.25rem 1.5rem",
        color: "var(--website-muted, #64748b)",
      }}
    >
      {heading ? <h2 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>{heading}</h2> : null}
      <p style={{ margin: 0, fontSize: "0.9375rem" }}>{message}</p>
    </div>
  );
}
