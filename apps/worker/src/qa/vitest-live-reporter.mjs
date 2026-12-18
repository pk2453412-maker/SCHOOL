import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../");
const safeRunId = /^[a-f0-9-]{36}$/i;

function eventPath() {
  const runId = process.env.QA_RUN_ID ?? "";
  if (!safeRunId.test(runId)) throw new Error("The QA run id is invalid.");
  const runRoot = path.resolve(repoRoot, "artifacts/qa/runs", runId, "qa-results");
  return { runRoot, file: path.join(runRoot, "runner-events.jsonl") };
}

function clean(value, maxLength = 1_200) {
  return String(value ?? "")
    .replace(/https?:\/\/[^\s/@:]+:[^\s/@]+@[^\s]+/gi, "https://[REDACTED]@host")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/\b(password|passwd|secret|token|authorization|api[_-]?key)(\s*[:=]\s*)[^\s,;]+/gi, "$1$2[REDACTED]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, maxLength);
}

function relativeSource(moduleId) {
  if (!moduleId) return null;
  const relative = path.relative(repoRoot, moduleId).replaceAll(path.sep, "/");
  return relative && !relative.startsWith("../") && !path.isAbsolute(relative) ? relative.slice(0, 500) : null;
}

export default class QaVitestLiveReporter {
  async emit(event) {
    const target = eventPath();
    await mkdir(target.runRoot, { recursive: true });
    await appendFile(target.file, `${JSON.stringify(event)}\n`, "utf8");
  }

  async onTestModuleStart(module) {
    await this.emit({
      type: "MODULE_STARTED",
      file: relativeSource(module.moduleId),
      at: new Date().toISOString(),
    });
  }

  async onTestCaseReady(testCase) {
    await this.emit({
      type: "TEST_STARTED",
      id: clean(testCase.id, 200),
      name: clean(testCase.fullName, 500),
      file: relativeSource(testCase.module.moduleId),
      line: testCase.location?.line ?? null,
      at: new Date().toISOString(),
    });
  }

  async onTestCaseResult(testCase) {
    const result = testCase.result();
    const errors = "errors" in result && Array.isArray(result.errors) ? result.errors : [];
    const flaky = result.state === "passed" && errors.length > 0;
    const diagnostic = testCase.diagnostic?.();
    await this.emit({
      type: "TEST_RESULT",
      id: clean(testCase.id, 200),
      name: clean(testCase.fullName, 500),
      state: result.state,
      flaky,
      durationMs: Number.isFinite(diagnostic?.duration) ? Math.max(0, Math.round(diagnostic.duration)) : 0,
      file: relativeSource(testCase.module.moduleId),
      line: testCase.location?.line ?? null,
      failureMessage: errors.map((error) => clean(error.message)).filter(Boolean).join(" | ").slice(0, 1_200),
      at: new Date().toISOString(),
    });
  }
}
