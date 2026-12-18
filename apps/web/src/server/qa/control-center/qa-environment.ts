import "server-only";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { requireFreshQaIsolationAttestation, type QaIsolationAttestation } from "../visual/isolation-guard";

export interface QaEnvironmentStatus {
  status: "VERIFIED" | "NOT_CONFIGURED" | "BLOCKED";
  targetLabel: string;
  verifiedAt: string | null;
  expiresAt: string | null;
  checks: Array<{ key: string; state: "PASS" | "BLOCKED"; summary: string }>;
}

export interface QaExecutionEnvironment {
  databaseUrl: string;
  redisUrl: string;
  baseUrl: string;
  storageRoot: string;
  repoRoot: string;
  attestation: QaIsolationAttestation;
}

function isLoopback(hostname: string): boolean {
  return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname);
}

export function getQaRepositoryRoot(): string {
  const candidates = [process.cwd(), path.resolve(process.cwd(), "../..")];
  const root = candidates.find((candidate) =>
    ["apps/web/package.json", "packages/database/prisma/schema.prisma", "vitest.config.ts"].every((file) =>
      existsSync(path.join(candidate, file)),
    ),
  );
  if (!root) throw new Error("QA repository root could not be resolved.");
  return root;
}

function parseQaRedisIndex(value: string): { hostname: string; port: string; index: number } {
  const url = new URL(value);
  if (!isLoopback(url.hostname)) throw new Error("Dedicated QA Redis must use a loopback host.");
  const indexText = url.pathname.replace(/^\//, "");
  const index = indexText ? Number(indexText) : 0;
  if (!Number.isInteger(index) || index < 1 || index > 15)
    throw new Error("Dedicated QA Redis must use logical database 1 through 15.");
  return { hostname: url.hostname, port: url.port || "6379", index };
}

function matchesRedis(leftValue: string, rightValue: string): boolean {
  try {
    const left = parseQaRedisIndex(leftValue);
    const right = parseQaRedisIndex(rightValue);
    return left.hostname === right.hostname && left.port === right.port && left.index === right.index;
  } catch {
    return false;
  }
}

async function buildEnvironmentStatus(): Promise<{
  status: QaEnvironmentStatus;
  environment: QaExecutionEnvironment | null;
}> {
  const repoRoot = getQaRepositoryRoot();
  const required = [
    process.env.ARCLIVO_QA_ENABLED === "true",
    Boolean(process.env.ARCLIVO_QA_DATABASE_URL),
    Boolean(process.env.ARCLIVO_QA_QUEUE_REDIS_URL),
    Boolean(process.env.QA_BASE_URL),
    process.env.STORAGE_ROOT === "storage/qa",
  ];
  const missing = required.some((value) => !value);
  if (missing) {
    return {
      status: {
        status: "NOT_CONFIGURED",
        targetLabel: "Dedicated local QA environment",
        verifiedAt: null,
        expiresAt: null,
        checks: [
          {
            key: "configuration",
            state: "BLOCKED",
            summary: "Set the explicit QA database, QA Redis, loopback application, storage, and enablement settings in the isolated QA process.",
          },
        ],
      },
      environment: null,
    };
  }

  try {
    const databaseUrl = process.env.ARCLIVO_QA_DATABASE_URL!;
    const redisUrl = process.env.ARCLIVO_QA_QUEUE_REDIS_URL!;
    const baseUrl = process.env.QA_BASE_URL!;
    const database = new URL(databaseUrl);
    const databaseName = decodeURIComponent(database.pathname.replace(/^\//, ""));
    const runtimeRole = decodeURIComponent(database.username);
    if (
      !isLoopback(database.hostname) ||
      !/(^|[_-])(qa|test)([_-]|$)/i.test(databaseName) ||
      !runtimeRole ||
      /^(postgres|root|admin|migration|backup)$/i.test(runtimeRole)
    ) {
      throw new Error("QA PostgreSQL must be a loopback QA/test database using a restricted runtime role.");
    }
    const app = new URL(baseUrl);
    if (!isLoopback(app.hostname) || !["http:", "https:"].includes(app.protocol) || app.username || app.password)
      throw new Error("QA application target must be a loopback HTTP(S) origin without embedded credentials.");
    const selectedRedis = parseQaRedisIndex(redisUrl);
    if (process.env.REDIS_URL && matchesRedis(redisUrl, process.env.REDIS_URL))
      throw new Error("The QA queue must use a Redis database separate from the application queue.");
    const storageRoot = path.resolve(repoRoot, "storage/qa");
    const actualStorage = await fs.realpath(storageRoot).catch(() => null);
    if (!actualStorage || actualStorage.toLowerCase() !== storageRoot.toLowerCase())
      throw new Error("The isolated storage/qa directory is missing or resolves outside the repository.");
    const attestationPath = path.join(repoRoot, "artifacts/qa/environment-isolation.json");
    const attestation = await requireFreshQaIsolationAttestation({
      attestationPath,
      baseUrl,
      databaseUrl,
    });
    if (attestation.redisDbIndex !== selectedRedis.index)
      throw new Error("QA Redis does not match the database index in the fresh isolation attestation.");

    const expiresAt = new Date(Date.parse(attestation.verifiedAt) + 10 * 60_000).toISOString();
    return {
      status: {
        status: "VERIFIED",
        targetLabel: "Dedicated local QA environment",
        verifiedAt: attestation.verifiedAt,
        expiresAt,
        checks: [
          { key: "database", state: "PASS", summary: "Restricted loopback QA PostgreSQL role was verified." },
          { key: "redis", state: "PASS", summary: `Dedicated loopback QA Redis database ${selectedRedis.index} was verified.` },
          { key: "application", state: "PASS", summary: "Test target is a loopback QA application origin." },
          { key: "storage", state: "PASS", summary: "Artifacts are isolated under the repository storage/qa directory." },
        ],
      },
      environment: { databaseUrl, redisUrl, baseUrl, storageRoot, repoRoot, attestation },
    };
  } catch {
    return {
      status: {
        status: "BLOCKED",
        targetLabel: "Dedicated local QA environment",
        verifiedAt: null,
        expiresAt: null,
        checks: [
          {
            key: "isolation",
            state: "BLOCKED",
            summary: "Isolation could not be positively verified. Run `pnpm qa:isolation:verify` in the dedicated QA process and correct its configuration before scheduling tests.",
          },
        ],
      },
      environment: null,
    };
  }
}

export async function getQaEnvironmentStatus(): Promise<QaEnvironmentStatus> {
  const result = await buildEnvironmentStatus();
  return result.status;
}

export async function requireQaExecutionEnvironment(): Promise<QaExecutionEnvironment> {
  const result = await buildEnvironmentStatus();
  if (!result.environment) {
    throw new Error(result.status.checks[0]?.summary ?? "QA environment verification is blocked.");
  }
  return result.environment;
}
