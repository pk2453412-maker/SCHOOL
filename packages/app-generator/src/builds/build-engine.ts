import { execFile } from "node:child_process";
import os from "node:os";
import { statfs } from "node:fs/promises";
import { promisify } from "node:util";
import type {
  BuildEnvironmentPreflightReport,
  BuildStageState,
  BuildToolStatus,
} from "../types/white-label";
import { getWhiteLabelStorageRoots } from "../storage/paths";

const execFileAsync = promisify(execFile);

const BUILD_STATE_TRANSITIONS: Record<BuildStageState, readonly BuildStageState[]> = {
  DRAFT: ["VALIDATING", "QUEUED", "FAILED", "CANCELLED"],
  VALIDATING: ["QUEUED", "PREPARING", "FAILED", "CANCELLED"],
  QUEUED: ["VALIDATING", "PREPARING", "FAILED", "CANCELLED"],
  PREPARING: ["BUILDING", "FAILED", "CANCELLED"],
  BUILDING: ["SIGNING", "FAILED", "CANCELLED"],
  SIGNING: ["VERIFYING", "FAILED", "CANCELLED"],
  VERIFYING: ["COMPLETED", "FAILED", "CANCELLED"],
  COMPLETED: [],
  FAILED: ["QUEUED", "CANCELLED"],
  CANCELLED: ["QUEUED"],
};

export function canTransitionBuildState(from: BuildStageState, to: BuildStageState): boolean {
  return BUILD_STATE_TRANSITIONS[from].includes(to);
}

export function sanitizeBuildLogMessage(raw: string): string {
  return raw
    .replace(/Authorization\s*[:=]\s*(?:Bearer|Basic)\s+[^\s'"]+/gi, "Authorization=[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/(password|storepass|keypass|secret|token|apikey|api_key|authorization)\s*[:=]\s*['"]?[^\s'"]+['"]?/gi, "$1=[REDACTED]")
    .replace(/postgresql:\/\/[^\s]+/gi, "postgresql://[REDACTED]")
    .replace(/redis:\/\/[^\s]+/gi, "redis://[REDACTED]")
    .slice(0, 1950);
}

async function probeCommand(cmd: string, args: string[] = ["--version"]): Promise<BuildToolStatus> {
  const locator = process.platform === "win32" ? "where.exe" : "which";
  try {
    const { stdout: located } = await execFileAsync(locator, [cmd], { timeout: 3000 });
    const firstPath = located.split(/\r?\n/)[0]?.trim() || null;
    if (!firstPath) return { available: false, path: null, version: null };
    try {
      const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: 4000 });
      const firstLine = (stdout || stderr).split(/\r?\n/).find((line) => line.trim().length > 0)?.trim() ?? null;
      return { available: true, path: firstPath, version: firstLine };
    } catch {
      return { available: true, path: firstPath, version: null };
    }
  } catch {
    return { available: false, path: null, version: null };
  }
}

export async function runAndroidBuildPreflight(): Promise<BuildEnvironmentPreflightReport> {
  const roots = getWhiteLabelStorageRoots();
  let diskFreeMb: number | null = null;
  try {
    const fsStats = await statfs(roots.storageBase).catch(() => statfs(process.cwd()));
    diskFreeMb = Math.round((Number(fsStats.bavail) * Number(fsStats.bsize)) / 1048576);
  } catch {
    diskFreeMb = null;
  }

  const [node, pnpm, java, javac, keytool, gradle, adb, apksigner, docker] = await Promise.all([
    probeCommand("node", ["-v"]),
    probeCommand("pnpm", ["-v"]),
    probeCommand("java", ["-version"]),
    probeCommand("javac", ["-version"]),
    probeCommand("keytool", ["-help"]),
    probeCommand("gradle", ["-v"]),
    probeCommand("adb", ["version"]),
    probeCommand("apksigner", ["version"]),
    probeCommand("docker", ["--version"]),
  ]);

  const androidSdkRoot = process.env.ANDROID_SDK_ROOT ?? process.env.ANDROID_HOME ?? null;
  const javaHome = process.env.JAVA_HOME ?? null;

  const missingPrerequisites: string[] = [];
  if (!java.available) missingPrerequisites.push("Java Runtime / JDK (`java`) is not installed.");
  if (!javac.available) missingPrerequisites.push("Java Compiler (`javac`) is not installed.");
  if (!keytool.available) missingPrerequisites.push("Java Keytool (`keytool`) is not installed.");
  if (!androidSdkRoot) missingPrerequisites.push("ANDROID_HOME / ANDROID_SDK_ROOT environment variable is not configured.");
  if (!gradle.available) missingPrerequisites.push("System Gradle (`gradle`) or Android SDK platform build-tools missing.");
  if (!apksigner.available) missingPrerequisites.push("Android `apksigner` CLI is not on PATH.");
  if (diskFreeMb !== null && diskFreeMb < 10_240) missingPrerequisites.push(`Low free disk space (${diskFreeMb} MiB free; >= 10240 MiB recommended for Android Gradle builds).`);

  const androidBuildReady = java.available && javac.available && keytool.available && Boolean(androidSdkRoot);
  const signingReady = keytool.available && apksigner.available;

  return {
    checkedAt: new Date().toISOString(),
    osPlatform: os.platform(),
    osRelease: os.release(),
    cpuCount: os.cpus().length,
    ramTotalMb: Math.round(os.totalmem() / 1048576),
    ramFreeMb: Math.round(os.freemem() / 1048576),
    diskFreeMb,
    androidSdkRoot,
    javaHome,
    androidBuildReady,
    signingReady,
    tools: { node, pnpm, java, javac, keytool, gradle, adb, apksigner, docker },
    missingPrerequisites,
  };
}
