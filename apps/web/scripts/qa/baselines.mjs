import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../");
const baselineRoot = path.join(repoRoot, "artifacts/qa/visual-baselines");
const runRoot = path.join(repoRoot, "artifacts/qa/runs");

function requireSafeId(value, label) {
  if (!value || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}$/.test(value)) {
    throw new Error(`${label} must contain only letters, numbers, dots, underscores, and hyphens.`);
  }
  return value;
}

function flag(name) {
  const index = process.argv.indexOf(`--${name}`);
  if (index < 0 || !process.argv[index + 1]) throw new Error(`Missing --${name}.`);
  return process.argv[index + 1];
}

async function list() {
  const root = path.join(baselineRoot, "candidates");
  let entries = [];
  try {
    entries = await fs.readdir(root);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const rows = [];
  for (const entry of entries.sort()) {
    const recordPath = path.join(root, entry, "candidate.json");
    try {
      const record = JSON.parse(await fs.readFile(recordPath, "utf8"));
      if (record.schemaVersion === 1 && record.candidateId === entry) rows.push(record);
    } catch {
      /* Invalid candidate directories are intentionally not approvable. */
    }
  }
  process.stdout.write(`${JSON.stringify({ schemaVersion: 1, candidates: rows }, null, 2)}\n`);
}

async function prepare() {
  const visualTestId = requireSafeId(flag("visual-test-id"), "Visual test id");
  const runId = requireSafeId(flag("run-id"), "Run id");
  if (visualTestId.length > 100 || runId.length > 40)
    throw new Error("Visual test id or run id is too long.");
  const source = path.join(runRoot, runId, "visual", visualTestId, "current.png");
  const bytes = await fs.readFile(source);
  if (bytes.length < 8 || bytes[0] !== 0x89 || bytes.subarray(1, 4).toString() !== "PNG") {
    throw new Error("Run evidence is not a valid PNG screenshot.");
  }
  const candidateId = `${visualTestId}--${runId}`;
  const directory = path.join(baselineRoot, "candidates", candidateId);
  await fs.mkdir(directory, { recursive: true });
  const screenshotPath = path.join(directory, "screenshot.png");
  await fs.writeFile(screenshotPath, bytes, { flag: "wx" });
  const record = {
    schemaVersion: 1,
    candidateId,
    visualTestId,
    runId,
    screenshotPath: path.relative(baselineRoot, screenshotPath).replaceAll(path.sep, "/"),
    sha256: createHash("sha256").update(bytes).digest("hex"),
    createdAt: new Date().toISOString(),
    state: "BASELINE_CANDIDATE",
  };
  await fs.writeFile(
    path.join(directory, "candidate.json"),
    `${JSON.stringify(record, null, 2)}\n`,
    "utf8",
  );
  process.stdout.write(`${JSON.stringify(record, null, 2)}\n`);
}

async function approve() {
  const candidateId = requireSafeId(flag("id"), "Candidate id");
  const approvedBy = flag("by").trim();
  const reason = flag("reason").trim();
  if (!approvedBy || !reason) throw new Error("Approval requires an approver and a review reason.");
  const directory = path.join(baselineRoot, "candidates", candidateId);
  const recordPath = path.join(directory, "candidate.json");
  const record = JSON.parse(await fs.readFile(recordPath, "utf8"));
  if (
    record.schemaVersion !== 1 ||
    record.candidateId !== candidateId ||
    record.state !== "BASELINE_CANDIDATE"
  ) {
    throw new Error("Only a pending candidate with a matching identifier can be approved.");
  }
  requireSafeId(record.visualTestId, "Visual test id");
  const screenshotPath = path.join(directory, "screenshot.png");
  const screenshot = await fs.readFile(screenshotPath);
  if (createHash("sha256").update(screenshot).digest("hex") !== record.sha256) {
    throw new Error("Candidate screenshot hash does not match its review record.");
  }
  const approvedPath = path.join(baselineRoot, "approved", `${record.visualTestId}.png`);
  await fs.mkdir(path.dirname(approvedPath), { recursive: true });
  await fs.copyFile(screenshotPath, approvedPath);
  Object.assign(record, {
    state: "BASELINE_APPROVED",
    approval: { approvedAt: new Date().toISOString(), approvedBy, reason },
  });
  await fs.writeFile(recordPath, `${JSON.stringify(record, null, 2)}\n`, "utf8");
  process.stdout.write(`${JSON.stringify(record, null, 2)}\n`);
}

try {
  const command = process.argv[2];
  if (command === "list") await list();
  else if (command === "prepare") await prepare();
  else if (command === "approve") await approve();
  else throw new Error("Usage: baselines.mjs <list|prepare|approve> [validated flags]");
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
