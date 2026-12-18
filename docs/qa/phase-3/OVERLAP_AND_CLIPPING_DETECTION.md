# Overlap and clipping detection

The reusable browser inspector measures viewport/document dimensions, visible element and parent rectangles, client/scroll extents, overflow behavior, text clipping, interactive sibling overlap, and image load/aspect data. It reports stable finding IDs, route/feature/component, viewport, severity, expected behavior, observed dimensions, screenshot link, and review status.

Horizontal scrolling explicitly marked with `data-qa-allow-overflow` or a scroll container is not treated as page overflow. Intentional overlays can use `data-qa-overlay`. Unit checks cover overflow, clipped text, overlapping controls, scroll regions, and overlay exceptions. No application route was inspected in a browser in this phase.
