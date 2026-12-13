import crypto from "node:crypto";
import { validateResponsiveGridLayout, type GridWidgetPlacement } from "../layouts/index.js";

export function createDashboardConcurrencyToken(versionNumber: number, updatedAtIso: string): string {
  return crypto
    .createHash("sha256")
    .update(`v${versionNumber}:${updatedAtIso}`)
    .digest("hex")
    .slice(0, 24);
}

export function assertDashboardOptimisticConcurrency(expectedToken: string | undefined, actualToken: string): void {
  if (expectedToken && expectedToken !== actualToken) {
    throw new Error(
      "CONCURRENCY_CONFLICT: Dashboard was updated concurrently by another user. Reload the latest version before publishing.",
    );
  }
}

export function validateDashboardDraftPublish(placements: ReadonlyArray<GridWidgetPlacement>): void {
  const result = validateResponsiveGridLayout(placements);
  if (!result.valid) {
    throw new Error(`INVALID_DASHBOARD_LAYOUT: ${result.errors.join(" ")}`);
  }
}
