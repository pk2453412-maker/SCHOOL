import { launchBrowserSession } from "./cdp-harness";
import { runAuthenticationSpec } from "./authentication.spec";
import { runNavigationSpec } from "./navigation.spec";
import { runDashboardSpec } from "./dashboard.spec";
import { runLeadsSpec } from "./leads.spec";
import { runProspectsSpec } from "./prospects.spec";
import { runDemosSpec } from "./demos.spec";
import { runFollowUpsSpec } from "./follow-ups.spec";
import { runOnboardingSpec } from "./onboarding.spec";
import { runAnalyticsSpec } from "./analytics.spec";
import { runPermissionsSpec } from "./permissions.spec";
import { runAssignmentIsolationSpec } from "./assignment-isolation.spec";
import { runCompleteWorkflowSpec } from "./complete-workflow.spec";

const SPECS = [
  { name: "authentication.spec.ts", fn: runAuthenticationSpec },
  { name: "navigation.spec.ts", fn: runNavigationSpec },
  { name: "dashboard.spec.ts", fn: runDashboardSpec },
  { name: "leads.spec.ts", fn: runLeadsSpec },
  { name: "prospects.spec.ts", fn: runProspectsSpec },
  { name: "demos.spec.ts", fn: runDemosSpec },
  { name: "follow-ups.spec.ts", fn: runFollowUpsSpec },
  { name: "onboarding.spec.ts", fn: runOnboardingSpec },
  { name: "permissions.spec.ts", fn: runPermissionsSpec },
  { name: "complete-workflow.spec.ts", fn: runCompleteWorkflowSpec },
  { name: "analytics.spec.ts", fn: runAnalyticsSpec },
  { name: "assignment-isolation.spec.ts", fn: runAssignmentIsolationSpec },
] as const;

async function main() {
  const { page, close } = await launchBrowserSession();
  let passed = 0;
  let failed = 0;
  const results: Array<{ name: string; status: "PASS" | "FAIL"; durationMs: number; error?: string }> = [];

  try {
    for (const spec of SPECS) {
      const start = Date.now();
      try {
        await spec.fn(page);
        const durationMs = Date.now() - start;
        passed += 1;
        results.push({ name: spec.name, status: "PASS", durationMs });
        console.info(`✓ ${spec.name} (${durationMs}ms)`);
      } catch (err) {
        const durationMs = Date.now() - start;
        failed += 1;
        const message = err instanceof Error ? err.message : String(err);
        results.push({ name: spec.name, status: "FAIL", durationMs, error: message });
        console.error(`✗ ${spec.name} (${durationMs}ms): ${message}`);
      }
    }
  } finally {
    await close();
  }

  console.info(JSON.stringify({ total: SPECS.length, passed, failed, results }, null, 2));
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("E2E runner failed:", err);
  process.exit(1);
});
