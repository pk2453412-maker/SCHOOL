"use client";

import { useDroppable } from "@dnd-kit/core";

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

  return (
    <div
      ref={setNodeRef}
      className="wb-drop-slot"
      data-over={isOver && activeDragValid ? "true" : "false"}
      data-invalid={isOver && !activeDragValid ? "true" : "false"}
      aria-label={`Insert slot ${slotIndex + 1}`}
      data-testid={`drop-slot-${slotIndex}`}
    >
      {isOver ? (activeDragValid ? label : "Drop rejected by page limits") : null}
    </div>
  );
}
