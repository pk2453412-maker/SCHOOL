# Platform Status Architecture & Video Academy Manifest

**Sources:**  
- `apps/web/src/features/marketing/platform-status/status-classifier.ts`  
- `apps/web/src/server/marketing/platform-status.service.ts`  
- `apps/web/src/features/marketing/academy/academy-catalog.ts`  
- `apps/web/src/app/api/v1/public/academy/media/[...path]/route.ts`  

---

## 1. Platform Status Honesty Model (`/status`, `/api/v1/public/status`)

- **Allowed Component States:** `OPERATIONAL`, `DEGRADED`, `PARTIAL_OUTAGE`, `MAJOR_OUTAGE`, `MAINTENANCE`, `UNKNOWN`, `NOT_MONITORED`.
- **Staleness Policy:** Telemetry snapshots (`ServiceHealthSnapshot`) older than `10 minutes` (`600,000 ms`) automatically classify as `UNKNOWN` (`stale: true`).
- **Missing Telemetry Windows:** Empty intervals in `24h`, `7d`, and `30d` timelines render neutrally as `NO_DATA` ("No Telemetry Sample") rather than green availability bars or invented `99.9%` metrics.
- **Partial Local Runtime Rule:** When database/Redis/external off-VPS collectors are unconfigured (such as local validation without `.env`), only `public-website` records an in-process HTTP response and `deriveOverallPlatformState` classifies overall platform health honestly as `NOT_MONITORED`.
- **Private Data Exclusion:** Only `PlatformIncident` rows with `publishedAt != null` and `MaintenanceSchedule` rows with `publicVisible = true AND publishedAt != null` appear publicly. Internal support ticket notes remain strictly excluded.

---

## 2. Video Academy Manifest (`/academy`, `storage/public/academy/`)

- **Current Video Count:** **0 / 15** `.mp4` / `.webm` binaries published (`hasPublishedVideoFile: false` across all 15 lessons; `ffmpeg` and Playwright video capture tools are not commissioned in this environment).
- **Published Artifacts per Lesson:** Lesson objectives, step-by-step instructions, interactive sandbox walkthrough destinations (`/demo/school`, `/studio`, `/docs`), shot sequence plans, and complete narration transcript drafts.
- **Role Learning Paths (5 Paths):** School Administrator (`5` tutorials), Teacher (`3`), Accountant (`2`), Website Manager (`3`), Student & Parent (`3`).
- **HTTP Range Media Handler (`/api/v1/public/academy/media/[...path]`):** Strictly allowlists `[videos, thumbnails, captions, transcripts]` and `[.mp4, .webm, .vtt, .txt, .webp, .png]`, rejects `..` traversal and disallowed paths with HTTP `403`, and supports HTTP `206` Byte-Range streaming cleanly for future video encoding drops.
