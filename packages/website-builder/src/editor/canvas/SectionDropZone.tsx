"use client";

import { useDroppable } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import { useWebsiteEditorStore } from "../store/editor-context";

export function SectionDropZone({
  slotIndex,
  activeDragValid = true,
  label = "Drop component here",
}: {
  slotIndex: number;
  activeDragValid?: boolean;
  label?: string;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `slot:${slotIndex}`,
    data: { slotIndex },
  });
  const setPendingInsertIndex = useWebsiteEditorStore((s) => s.setPendingInsertIndex);
  const setActiveLeftTab = useWebsiteEditorStore((s) => s.setActiveLeftTab);
  const pendingInsertIndex = useWebsiteEditorStore((s) => s.pendingInsertIndex);
  const canEdit = useWebsiteEditorStore(
    (s) => s.permissions.canEditContent || s.permissions.canEditDesign,
  );

  const isTarget = pendingInsertIndex === slotIndex;

  return (
    <div
      ref={setNodeRef}
      className={`wb-drop-slot ${isTarget ? "wb-drop-slot-target" : ""}`}
      data-over={isOver && activeDragValid ? "true" : "false"}
      data-invalid={isOver && !activeDragValid ? "true" : "false"}
      aria-label={`Insert slot ${slotIndex + 1}`}
      data-testid={`drop-slot-${slotIndex}`}
    >
      {isOver ? (
        activeDragValid ? label : "Drop rejected by page limits"
      ) : canEdit ? (
        <button
          type="button"
          className="wb-insert-slot-btn"
          data-testid={`insert-slot-btn-${slotIndex}`}
          aria-label={`Insert section at position ${slotIndex + 1}`}
          onClick={(e) => {
            e.stopPropagation();
            setPendingInsertIndex(isTarget ? null : slotIndex);
            if (!isTarget) {
              setActiveLeftTab("components");
            }
          }}
        >
          <Plus size={11} aria-hidden="true" />
          <span>{isTarget ? "Choose a section in the left panel…" : "Insert section"}</span>
        </button>
      ) : null}
    </div>
  );
}
