"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export function FaqAccordionClient({
  items,
}: {
  items: ReadonlyArray<{ question: string; answer: string }>;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        const panelId = `ws-faq-panel-${idx}`;
        const buttonId = `ws-faq-trigger-${idx}`;
        return (
          <div key={`${item.question}-${idx}`} className="ws-card" style={{ padding: 0, overflow: "hidden" }}>
            <h3 style={{ margin: 0, fontSize: "1.05rem" }}>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "1rem",
                  padding: "1.15rem 1.35rem",
                  border: "none",
                  background: "transparent",
                  color: "inherit",
                  font: "inherit",
                  fontWeight: 600,
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <span>{item.question}</span>
                <ChevronDown
                  aria-hidden="true"
                  size={18}
                  style={{
                    flexShrink: 0,
                    transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 160ms ease",
                  }}
                />
              </button>
            </h3>
            {isOpen ? (
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                style={{
                  padding: "0 1.35rem 1.2rem",
                  color: "var(--website-text, #475569)",
                  fontSize: "0.95rem",
                }}
              >
                <p style={{ margin: 0 }}>{item.answer}</p>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
