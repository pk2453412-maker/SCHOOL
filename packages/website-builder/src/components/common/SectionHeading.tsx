export function SectionHeading({
  eyebrow,
  heading,
  description,
  align,
  as = "h2",
}: {
  eyebrow?: string;
  heading?: string;
  description?: string;
  align?: "left" | "center" | "right";
  as?: "h1" | "h2" | "h3";
}) {
  if (!eyebrow && !heading && !description) return null;
  const HeadingTag = as;
  return (
    <div style={{ marginBottom: "1.75rem", ...(align ? { textAlign: align } : {}) }}>
      {eyebrow ? <span className="ws-eyebrow">{eyebrow}</span> : null}
      {heading ? <HeadingTag className="ws-section-heading">{heading}</HeadingTag> : null}
      {description ? <p className="ws-section-lead">{description}</p> : null}
    </div>
  );
}
