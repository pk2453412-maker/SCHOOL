import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverQaChangedFiles, isQaExecutionLevel, planQaChanges } from "../../../web/src/server/qa/control-center/change-selection";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../");
const args = process.argv.slice(2);
const options = new Map<string, string>();
for (let index = 0; index < args.length; index += 1) {
  const key = args[index];
  if (!["--base-sha", "--head-sha", "--level"].includes(key) || !args[index + 1]) {
    process.stderr.write("Usage: pnpm qa:changed [--base-sha <git-sha> --head-sha <git-sha>] [--level <CHANGED_MODULE|VISUAL_DOCUMENT|QUICK_SMOKE|FUNCTIONAL_REGRESSION|FULL_RELEASE>]\n");
    process.exitCode = 2;
    process.exit();
  }
  if (options.has(key)) {
    process.stderr.write(`Duplicate option: ${key}\n`);
    process.exitCode = 2;
    process.exit();
  }
  options.set(key, args[index + 1]);
  index += 1;
}

const baseSha = options.get("--base-sha");
const headSha = options.get("--head-sha");
if (Boolean(baseSha) !== Boolean(headSha)) {
  process.stderr.write("--base-sha and --head-sha must be supplied together.\n");
  process.exitCode = 2;
  process.exit();
}
const requestedLevel = options.get("--level") ?? "CHANGED_MODULE";
if (!isQaExecutionLevel(requestedLevel)) {
  process.stderr.write("The requested execution level is not registered.\n");
  process.exitCode = 2;
  process.exit();
}

process.chdir(repoRoot);
try {
  const changedFiles = await discoverQaChangedFiles({ baseSha, headSha });
  const plan = planQaChanges(changedFiles, requestedLevel);
  process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
  process.stdout.write("Selection only: start the listed approved profiles from /admin/qa/code-changes after QA isolation is VERIFIED. No tests or application state were changed by this command.\n");
  if (plan.changedFiles.length === 0) process.exitCode = 1;
} catch {
  process.stderr.write("Could not inspect Git changes. Run this command from a valid repository checkout and use hexadecimal commit IDs for comparisons.\n");
  process.exitCode = 1;
}
