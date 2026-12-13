# Architecture: Drag-and-Drop & Accessible Reordering Engine

Visual layout rearrangement is implemented with `@dnd-kit/core`, `@dnd-kit/sortable`, and `@dnd-kit/utilities` in `packages/website-builder/src/editor/`.

## Supported Operations & Guards

- **Palette Insertion (`useDraggable`)**: Dragging or clicking any approved component card in `ComponentLibraryCard` passes `DragItemPayload { kind: "new-component", componentKey }` to the active `DndContext`. `validateComponentDrop` verifies the key exists in `websiteComponentRegistry`, checks plan entitlement (`allowPremiumComponents`), and confirms the active page has fewer than `EDITOR_LIMITS.MAX_SECTIONS_PER_PAGE` (50) sections.
- **Section Reordering (`useSortable`)**: Both canvas frames (`SortableSectionCanvasFrame`) and layers items (`LayerTreeItem`) share vertical sorting over sequential section indices. Locked sections (`section.style?.locked`) reject drag initiation cleanly.
- **Keyboard & Accessible Alternatives**: `KeyboardSensor` paired with `sortableKeyboardCoordinates` supports keyboard dragging, while `SectionActionToolbar` and `LayersPanel` expose explicit `Move Up` / `Move Down` buttons for mouse-free reordering.
- **Bounded Complexity & Depth**: Nested structures are bounded by `EDITOR_LIMITS.MAX_NESTING_DEPTH` (`3`) via `validateSectionNestingDepth` and `assertDraftComplexityWithinLimits`, preventing circular references or unbounded nesting trees.
