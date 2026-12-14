# Original Architectural Illustration System

Every visual illustration on the Connected Campus homepage uses cohesive original inline SVG vector art under `apps/web/src/features/marketing/illustrations/` alongside standalone exportable SVGs in `apps/web/public/marketing/`.

## Brand Mark Assets (`public/marketing/brand/` & `ArclivoBrandMark.tsx`)

- Geometric stepped-arch portal silhouette forming an interconnected institutional emblem (`#161B22` stone pillar, `#3156D8` cobalt tower, `#FFCB70` amber gateway lintel, `#BCE6CB` mint courtyard keystone).
- Variants delivered: `arclivo-symbol.svg`, `arclivo-mono.svg`, `arclivo-wordmark-light.svg`, `arclivo-wordmark-dark.svg`.

## Coherent Isometric & Drafting Illustrations

1. `CampusMasterIllustration.tsx`: `800×560` axonometric campus plate featuring consistent top-left shading, blueprint coordinates, mint courtyard quadrangle, pulsing `#3156D8` conduits (automatically halted under `prefers-reduced-motion: reduce`), and seven clickable buildings synchronized with an accessible button selector rail.
2. `SchoolDaySceneIllustration.tsx`: Dark-surface technical elevations matching all five chronological school-day chapters (`07:30 AM` to `06:00 PM`).
3. `EcosystemNetworkDiagram.tsx`: Four domain blocks converging on one multi-tenant PostgreSQL plinth.
4. `AutomationWorkflowDiagram.tsx`: Node-by-node conceptual flow diagrams for attendance confirmations and fee receipts.
5. `InfrastructureBlueprint.tsx`: Architectural security diagram illustrating RBAC enforcement, isolated `app.current_school_id` partitions, and separated private file storage.
6. `MegaMenuMicroIllustration.tsx`: Original fine-line marks for **Manage**, **Educate**, **Connect**, and **Understand**.
