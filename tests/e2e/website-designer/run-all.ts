import { launchDesignerBrowser } from "./cdp-harness";
import { runPortalAndRbacSpec } from "./portal-and-rbac.spec";
import { runHeaderAndPreviewMatrixSpec } from "./header-and-preview-matrix.spec";
import { runTemplatesAndParitySpec } from "./templates-and-parity.spec";
import { runVisualBuilderWorkflowSpec } from "./visual-builder-workflow.spec";

const SPECS = [
  { name: "portal-and-rbac.spec.ts", fn: runPortalAndRbacSpec },
  { name: "header-and-preview-matrix.spec.ts", fn: runHeaderAndPreviewMatrixSpec },
  { name: "templates-and-parity.spec.ts", fn: runTemplatesAndParitySpec },
  { name: "visual-builder-workflow.spec.ts", fn: runVisualBuilderWorkflowSpec },
] as const;

async function main() {
  const { page, close } = await launchDesignerBrowser();
  const results: Array<{ name: string; status: "PASS" | "FAIL"; durationMs: number; error?: string }> = [];
  let passed = 0;
  let failed = 0;

  const filter = process.argv[2]?.trim().toLowerCase();
  const activeSpecs = filter ? SPECS.filter((s) => s.name.toLowerCase().includes(filter)) : SPECS;

  try {
    for (const spec of activeSpecs) {
      const started = Date.now();
      try {
        await spec.fn(page);
        passed += 1;
        results.push({ name: spec.name, status: "PASS", durationMs: Date.now() - started });
        console.log(`PASS ${spec.name} (${Date.now() - started}ms)`);
      } catch (err) {
        failed += 1;
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ name: spec.name, status: "FAIL", durationMs: Date.now() - started, error: msg });
        console.error(`FAIL ${spec.name}: ${msg}`);
      }
    }
  } finally {
    await close();
  }

  console.log(JSON.stringify({ passed, failed, results }, null, 2));
  if (failed > 0) {
    process.exitCode = 1;
  }
}

void main();
