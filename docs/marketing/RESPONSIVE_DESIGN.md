# Responsive Design Architecture (Phase 1 & Phase 2)

Every marketing route adapts independently across mobile (`320px`, `360px`, `390px`, `430px`), tablet (`768px`, `1024px`), and desktop (`1440px`, `1920px`):

- **Navigation Breakpoint (`lg: 1024px`):** Switches cleanly from horizontal 5-link + mega-menu bar to full-screen accessible `MobileMarketingMenu` dialog with accordion capability drawers and `44×44px` tap targets.
- **Typographic Scaling:** CSS `clamp()` maintains readable hierarchy without single-word line explosions or clipping at `320px`.
- **Interactive Diagram Adaptation:** Complex multi-node SVG plates (`CampusMasterIllustration`, `EcosystemNetworkDiagram`, `MultiCampusNetwork`) pair scalable crisp viewBoxes with dedicated accessible segmented buttons/pills and stacked cards below on small screens rather than squeezing overlapping hover labels over vector art.
- **Horizontal Template & Workbench Previews:** Collapse cleanly from split architectural columns into ordered single-column reading bands with zero unintended horizontal overflow (`overflow-x`).
