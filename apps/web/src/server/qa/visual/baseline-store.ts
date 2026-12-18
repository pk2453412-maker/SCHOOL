import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export type BaselineApprovalState = "BASELINE_CANDIDATE" | "BASELINE_APPROVED";

export interface BaselineCandidateRecord {
  schemaVersion: 1;
  candidateId: string;
  visualTestId: string;
  runId: string;
  screenshotPath: string;
  sha256: string;
  createdAt: string;
  state: BaselineApprovalState;
  approval?: { approvedAt: string; approvedBy: string; reason: string };
}

function safeId(value: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}$/.test(value)) {
    throw new Error(
      "Baseline identifiers may contain only letters, numbers, dots, underscores, and hyphens.",
    );
  }
  return value;
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function createBaselineCandidate(input: {
  baselineRoot: string;
  visualTestId: string;
  runId: string;
  screenshot: Buffer;
}): Promise<BaselineCandidateRecord> {
  const visualTestId = safeId(input.visualTestId);
  const runId = safeId(input.runId);
  if (visualTestId.length > 100 || runId.length > 40)
    throw new Error("Visual test id or run id is too long.");
  if (
    input.screenshot.length < 8 ||
    input.screenshot[0] !== 0x89 ||
    !input.screenshot.subarray(1, 4).equals(Buffer.from("PNG"))
  ) {
    throw new Error("Candidate evidence must be a PNG screenshot.");
  }
  const candidateId = `${visualTestId}--${runId}`;
  const candidateDir = path.resolve(input.baselineRoot, "candidates", candidateId);
  const screenshotPath = path.join(candidateDir, "screenshot.png");
  const record: BaselineCandidateRecord = {
    schemaVersion: 1,
    candidateId,
    visualTestId,
    runId,
    screenshotPath: path.relative(input.baselineRoot, screenshotPath).replaceAll(path.sep, "/"),
    sha256: createHash("sha256").update(input.screenshot).digest("hex"),
    createdAt: new Date().toISOString(),
    state: "BASELINE_CANDIDATE",
  };
  await fs.mkdir(candidateDir, { recursive: true });
  await fs.writeFile(screenshotPath, input.screenshot, { flag: "wx" });
  await writeJson(path.join(candidateDir, "candidate.json"), record);
  return record;
}

export async function listBaselineCandidates(
  baselineRoot: string,
): Promise<BaselineCandidateRecord[]> {
  const candidatesRoot = path.resolve(baselineRoot, "candidates");
  let entries: string[];
  try {
    entries = await fs.readdir(candidatesRoot);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const records: BaselineCandidateRecord[] = [];
  for (const entry of entries.sort()) {
    const candidatePath = path.resolve(candidatesRoot, entry, "candidate.json");
    try {
      const record = JSON.parse(
        await fs.readFile(candidatePath, "utf8"),
      ) as BaselineCandidateRecord;
      if (record.schemaVersion === 1 && record.candidateId === entry) records.push(record);
    } catch {
      // Invalid candidate folders remain untouched and are not presented as approvable baselines.
    }
  }
  return records;
}

export async function approveBaselineCandidate(input: {
  baselineRoot: string;
  candidateId: string;
  approvedBy: string;
  reason: string;
}): Promise<BaselineCandidateRecord> {
  const candidateId = safeId(input.candidateId);
  const approvedBy = input.approvedBy.trim();
  const reason = input.reason.trim();
  if (!approvedBy || !reason)
    throw new Error("Baseline approval requires an approver and a review reason.");

  const baselineRoot = path.resolve(input.baselineRoot);
  const candidateDir = path.resolve(baselineRoot, "candidates", candidateId);
  const screenshotPath = path.resolve(candidateDir, "screenshot.png");
  const recordPath = path.resolve(candidateDir, "candidate.json");
  const existing = JSON.parse(await fs.readFile(recordPath, "utf8")) as BaselineCandidateRecord;
  if (existing.candidateId !== candidateId || existing.state !== "BASELINE_CANDIDATE") {
    throw new Error("Only a pending candidate with a matching identifier can be approved.");
  }
  const screenshot = await fs.readFile(screenshotPath);
  const digest = createHash("sha256").update(screenshot).digest("hex");
  if (digest !== existing.sha256)
    throw new Error("Candidate screenshot hash does not match its review record.");

  const approvedPath = path.resolve(
    baselineRoot,
    "approved",
    `${safeId(existing.visualTestId)}.png`,
  );
  await fs.mkdir(path.dirname(approvedPath), { recursive: true });
  await fs.copyFile(screenshotPath, approvedPath);
  const record: BaselineCandidateRecord = {
    ...existing,
    state: "BASELINE_APPROVED",
    approval: { approvedAt: new Date().toISOString(), approvedBy, reason },
  };
  await writeJson(recordPath, record);
  return record;
}
