"use client";

import { useDraggable } from "@dnd-kit/core";
import { Lock, Plus, Star } from "lucide-react";
import type { WebsiteComponentDefinition } from "../../types";

export function ComponentLibraryCard({
  definition,
  lockedByPlan,
  isFavorite,
  onToggleFavorite,
  onInsert,
}: {
  definition: WebsiteComponentDefinition;
  lockedByPlan: boolean;
  isFavorite: boolean;
  onToggleFavorite: (key: string) => void;
  onInsert: (key: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `palette:${definition.key}`,
    disabled: lockedByPlan,
    data: {
      kind: "new-component",
      componentKey: definition.key,
    },
  });

  const dragStyle = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, opacity: 0.7 }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={{
        ...dragStyle,
        display: "grid",
        gap: 6,
        opacity: isDragging ? 0.55 : lockedByPlan ? 0.65 : 1,
      }}
      className="wb-card"
      data-testid={`component-card-${definition.key}`}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 6 }}>
        <div
          {...(lockedByPlan ? {} : attributes)}
          {...(lockedByPlan ? {} : listeners)}
          style={{
            flex: 1,
            minWidth: 0,
            cursor: lockedByPlan ? "not-allowed" : "grab",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 600, fontSize: 12.5 }}>{definition.displayName}</span>
            {definition.isPremium ? (
              <span
                style={{
                  fontSize: 10,
                  padding: "1px 5px",
                  borderRadius: 4,
                  background: "var(--wb-accent-soft)",
                  color: "var(--wb-accent)",
                  fontWeight: 600,
                }}
              >
                {lockedByPlan ? "Pro Locked" : "Pro"}
              </span>
            ) : null}
          </div>
          <div style={{ fontSize: 10.5, color: "var(--wb-muted)", marginTop: 2 }}>
            {definition.category} · v{definition.version}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <button
            type="button"
            className="wb-btn wb-btn-icon"
            style={{ width: 24, height: 24 }}
            onClick={() => onToggleFavorite(definition.key)}
            aria-label={`${isFavorite ? "Remove" : "Add"} ${definition.displayName} ${isFavorite ? "from" : "to"} favorites`}
            aria-pressed={isFavorite}
          >
            <Star
              size={12}
              fill={isFavorite ? "currentColor" : "none"}
              style={{ color: isFavorite ? "#eab308" : "var(--wb-muted)" }}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            className="wb-btn wb-btn-icon wb-btn-primary"
            style={{ width: 24, height: 24 }}
            disabled={lockedByPlan}
            onClick={() => onInsert(definition.key)}
            title={
              lockedByPlan
                ? "Upgrade subscription plan to unlock this premium component"
                : `Insert ${definition.displayName}`
            }
            aria-label={`Insert ${definition.displayName}`}
            data-testid={`insert-component-${definition.key}`}
          >
            {lockedByPlan ? <Lock size={11} aria-hidden="true" /> : <Plus size={12} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {definition.thumbnailPath ? (
        <img
          src={definition.thumbnailPath}
          alt=""
          loading="lazy"
          style={{
            width: "100%",
            height: 54,
            objectFit: "cover",
            borderRadius: 4,
            border: "1px solid var(--wb-border)",
            background: "#f8fafc",
          }}
        />
      ) : null}

      <p style={{ margin: 0, fontSize: 11.5, color: "var(--wb-muted)" }}>
        {definition.previewMetadata.summary} — {definition.description}
      </p>
    </div>
  );
}
