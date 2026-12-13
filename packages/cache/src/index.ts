import { domainToASCII } from "node:url";
import { isIP } from "node:net";
import { z } from "zod";

const uuidSchema = z.uuid();
const namespaceSchema = z.enum(["settings", "features", "profile"]);
const authorizationContextSchema = z.union([z.literal("platform"), z.uuid()]);

export interface RedisCacheClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "EX", ttlSeconds: number): Promise<"OK" | null>;
  del(key: string): Promise<number>;
}

export interface TenantCacheContext {
  schoolId: string;
}

export function tenantCacheKey(
  environment: "development" | "test" | "production",
  context: TenantCacheContext,
  namespace: "settings" | "features" | "profile",
): string {
  const schoolId = uuidSchema.parse(context.schoolId).toLowerCase();
  const parsedNamespace = namespaceSchema.parse(namespace);
  return `arclivo:${environment}:tenant:${schoolId}:${parsedNamespace}`;
}

export function domainCacheKey(
  environment: "development" | "test" | "production",
  hostname: string,
): string {
  const parsedHostname = domainToASCII(hostname.trim().replace(/\.$/, "")).toLowerCase();
  const labels = parsedHostname.split(".");
  if (
    !parsedHostname ||
    labels.length < 2 ||
    parsedHostname.length > 253 ||
    isIP(parsedHostname) !== 0 ||
    parsedHostname.includes("/") ||
    parsedHostname.includes("\\") ||
    parsedHostname.includes(":") ||
    labels.some((label) => label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label))
  ) {
    throw new Error("Invalid domain cache key");
  }

  return `arclivo:${environment}:domain:${parsedHostname}`;
}

export function authorizationCacheKey(input: {
  environment: "development" | "test" | "production";
  contextId: string;
  membershipId: string;
  policyVersion: number;
}): string {
  const contextId = authorizationContextSchema.parse(input.contextId).toLowerCase();
  const membershipId = uuidSchema.parse(input.membershipId).toLowerCase();
  if (!Number.isSafeInteger(input.policyVersion) || input.policyVersion < 1) {
    throw new RangeError("Authorization policy version must be a positive safe integer");
  }
  return `arclivo:${input.environment}:authz:${contextId}:${membershipId}:${input.policyVersion}`;
}

const safeCacheSegment = /^[a-z0-9._-]+$/i;

export function websiteCacheKey(input: {
  environment: "development" | "test" | "production";
  schoolId: string;
  websiteId: string;
  releaseId: string;
  pagePath: string;
  locale: string;
  hostname?: string;
  configVersion?: number;
}): string {
  const schoolId = uuidSchema.parse(input.schoolId).toLowerCase();
  const websiteId = uuidSchema.parse(input.websiteId).toLowerCase();
  const releaseId = uuidSchema.parse(input.releaseId).toLowerCase();
  const normalizedPath = input.pagePath.replace(/^\/+|\/+$/g, "").toLowerCase() || "home";
  const pathSegments = normalizedPath.split("/").filter(Boolean);
  if (
    pathSegments.some(
      (segment) => segment === "." || segment === ".." || !safeCacheSegment.test(segment),
    )
  ) {
    throw new Error("Invalid website page path for cache key");
  }
  const locale = input.locale.trim().toLowerCase();
  if (!/^[a-z]{2}(?:-[a-z0-9]{2,8})?$/i.test(locale)) {
    throw new Error("Invalid locale for website cache key");
  }
  const hostPart = input.hostname
    ? domainToASCII(input.hostname.trim().replace(/\.$/, "")).toLowerCase()
    : "default";
  if (!hostPart || hostPart.includes("/") || hostPart.includes("\\") || hostPart.includes(":")) {
    throw new Error("Invalid hostname for website cache key");
  }
  const configVersion = input.configVersion ?? 1;
  if (!Number.isSafeInteger(configVersion) || configVersion < 1) {
    throw new RangeError("Website config version must be a positive safe integer");
  }
  return `arclivo:${input.environment}:website:${schoolId}:${websiteId}:${releaseId}:v${configVersion}:${locale}:${hostPart}:${pathSegments.join("~")}`;
}

export function websiteSeoResourceCacheKey(input: {
  environment: "development" | "test" | "production";
  schoolId: string;
  resource: "sitemap" | "robots" | "redirects" | "seo-metadata";
  hostname?: string;
}): string {
  const schoolId = uuidSchema.parse(input.schoolId).toLowerCase();
  const resource = z.enum(["sitemap", "robots", "redirects", "seo-metadata"]).parse(input.resource);
  const hostPart = input.hostname
    ? domainToASCII(input.hostname.trim().replace(/\.$/, "")).toLowerCase()
    : "default";
  if (!hostPart || hostPart.includes("/") || hostPart.includes("\\") || hostPart.includes(":")) {
    throw new Error("Invalid hostname for SEO cache key");
  }
  return `arclivo:${input.environment}:website:${schoolId}:seo:${resource}:${hostPart}`;
}

export function dashboardCachePrefix(
  environment: "development" | "test" | "production",
  schoolId: string,
): string {
  const safeSchoolId = uuidSchema.parse(schoolId).toLowerCase();
  return `arclivo:${environment}:dashboard:${safeSchoolId}:`;
}

export function dashboardCacheKey(input: {
  environment: "development" | "test" | "production";
  schoolId: string;
  branchScope: string;
  academicSessionId: string;
  dateRangeKey: string;
  metricKey: string;
  permissionScopeHash: string;
  configVersion?: number;
}): string {
  const prefix = dashboardCachePrefix(input.environment, input.schoolId);
  const branchScope =
    input.branchScope === "all" ? "all" : uuidSchema.parse(input.branchScope).toLowerCase();
  const academicSessionId =
    input.academicSessionId === "none"
      ? "none"
      : uuidSchema.parse(input.academicSessionId).toLowerCase();
  const dateRangeKey = z
    .string()
    .regex(/^[a-z0-9._:-]{1,64}$/i)
    .parse(input.dateRangeKey);
  const metricKey = z
    .string()
    .regex(/^[a-z0-9._-]{1,80}$/i)
    .parse(input.metricKey);
  const permissionScopeHash = z
    .string()
    .regex(/^[a-f0-9]{8,64}$/i)
    .parse(input.permissionScopeHash);
  const configVersion = input.configVersion ?? 1;
  if (!Number.isSafeInteger(configVersion) || configVersion < 1) {
    throw new RangeError("Dashboard config version must be a positive safe integer");
  }
  return `${prefix}v${configVersion}:${branchScope}:${academicSessionId}:${dateRangeKey}:${permissionScopeHash}:${metricKey}`;
}

export async function invalidateSchoolDashboardCache(
  redis: RedisCacheClient & {
    scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
    del(...keys: string[]): Promise<number>;
  },
  environment: "development" | "test" | "production",
  schoolId: string,
): Promise<number> {
  const prefix = dashboardCachePrefix(environment, schoolId);
  if (typeof redis.scan !== "function") {
    return 0;
  }
  let cursor = "0";
  let deleted = 0;
  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${prefix}*`, "COUNT", "100");
    cursor = nextCursor;
    if (keys.length > 0) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== "0");
  return deleted;
}

export interface CacheLoadOptions<Value> {
  key: string;
  ttlSeconds: number;
  schema: z.ZodType<Value>;
  load: () => Promise<Value>;
  onCacheError: (error: unknown) => void;
}

export async function getCachedValue<Value>(
  redis: RedisCacheClient,
  options: CacheLoadOptions<Value>,
): Promise<Value> {
  if (
    !Number.isInteger(options.ttlSeconds) ||
    options.ttlSeconds < 1 ||
    options.ttlSeconds > 86_400
  ) {
    throw new RangeError("Cache TTL must be between 1 and 86400 seconds");
  }

  try {
    const cachedValue = await redis.get(options.key);
    if (cachedValue !== null) {
      try {
        return options.schema.parse(JSON.parse(cachedValue));
      } catch (error) {
        options.onCacheError(error);
      }
    }
  } catch (error) {
    options.onCacheError(error);
  }

  const loadedValue = await options.load();
  const validatedValue = options.schema.parse(loadedValue);
  try {
    await redis.set(options.key, JSON.stringify(validatedValue), "EX", options.ttlSeconds);
  } catch (error) {
    options.onCacheError(error);
  }
  return validatedValue;
}

export async function invalidateTenantCache(
  redis: RedisCacheClient,
  environment: "development" | "test" | "production",
  context: TenantCacheContext,
  namespace: "settings" | "features" | "profile",
): Promise<void> {
  await redis.del(tenantCacheKey(environment, context, namespace));
}

export function financeCachePrefix(
  environment: "development" | "test" | "production",
  schoolId: string,
): string {
  const safeSchoolId = uuidSchema.parse(schoolId).toLowerCase();
  return `arclivo:${environment}:finance:${safeSchoolId}:`;
}

export function financeCacheKey(input: {
  environment: "development" | "test" | "production";
  schoolId: string;
  branchScope: string;
  domain: "fees" | "accounting" | "payroll" | "dashboard" | "reports";
  metricKey: string;
  permissionScopeHash: string;
  configVersion?: number;
}): string {
  const prefix = financeCachePrefix(input.environment, input.schoolId);
  const branchScope =
    input.branchScope === "all" ? "all" : uuidSchema.parse(input.branchScope).toLowerCase();
  const domain = z
    .enum(["fees", "accounting", "payroll", "dashboard", "reports"])
    .parse(input.domain);
  const metricKey = z
    .string()
    .regex(/^[a-z0-9._:-]{1,80}$/i)
    .parse(input.metricKey);
  const permissionScopeHash = z
    .string()
    .regex(/^[a-f0-9]{8,64}$/i)
    .parse(input.permissionScopeHash);
  const configVersion = input.configVersion ?? 1;
  if (!Number.isSafeInteger(configVersion) || configVersion < 1) {
    throw new RangeError("Finance cache config version must be a positive safe integer");
  }
  return `${prefix}v${configVersion}:${domain}:${branchScope}:${permissionScopeHash}:${metricKey}`;
}

export async function invalidateSchoolFinanceCache(
  redis: RedisCacheClient & {
    scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
    del(...keys: string[]): Promise<number>;
  },
  environment: "development" | "test" | "production",
  schoolId: string,
): Promise<number> {
  const prefix = financeCachePrefix(environment, schoolId);
  if (typeof redis.scan !== "function") {
    return 0;
  }
  let cursor = "0";
  let deleted = 0;
  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${prefix}*`, "COUNT", "100");
    cursor = nextCursor;
    if (keys.length > 0) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== "0");
  return deleted;
}

export function examinationsCachePrefix(
  environment: "development" | "test" | "production",
  schoolId: string,
): string {
  const safeSchoolId = uuidSchema.parse(schoolId).toLowerCase();
  return `arclivo:${environment}:examinations:${safeSchoolId}:`;
}

export function examinationsCacheKey(input: {
  environment: "development" | "test" | "production";
  schoolId: string;
  branchScope: string;
  domain: "schedules" | "marks" | "results" | "analytics" | "dashboard";
  metricKey: string;
  permissionScopeHash: string;
  configVersion?: number;
}): string {
  const prefix = examinationsCachePrefix(input.environment, input.schoolId);
  const branchScope =
    input.branchScope === "all" ? "all" : uuidSchema.parse(input.branchScope).toLowerCase();
  const domain = z
    .enum(["schedules", "marks", "results", "analytics", "dashboard"])
    .parse(input.domain);
  const metricKey = z
    .string()
    .regex(/^[a-z0-9._:-]{1,80}$/i)
    .parse(input.metricKey);
  const permissionScopeHash = z
    .string()
    .regex(/^[a-f0-9]{8,64}$/i)
    .parse(input.permissionScopeHash);
  const configVersion = input.configVersion ?? 1;
  if (!Number.isSafeInteger(configVersion) || configVersion < 1) {
    throw new RangeError("Examination cache config version must be a positive safe integer");
  }
  return `${prefix}v${configVersion}:${domain}:${branchScope}:${permissionScopeHash}:${metricKey}`;
}

export async function invalidateSchoolExaminationsCache(
  redis: RedisCacheClient & {
    scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
    del(...keys: string[]): Promise<number>;
  },
  environment: "development" | "test" | "production",
  schoolId: string,
): Promise<number> {
  const prefix = examinationsCachePrefix(environment, schoolId);
  if (typeof redis.scan !== "function") {
    return 0;
  }
  let cursor = "0";
  let deleted = 0;
  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${prefix}*`, "COUNT", "100");
    cursor = nextCursor;
    if (keys.length > 0) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== "0");
  return deleted;
}

export function lmsCachePrefix(
  environment: "development" | "test" | "production",
  schoolId: string,
): string {
  const safeSchoolId = uuidSchema.parse(schoolId).toLowerCase();
  return `arclivo:${environment}:lms:${safeSchoolId}:`;
}

export function lmsCacheKey(input: {
  environment: "development" | "test" | "production";
  schoolId: string;
  branchScope: string;
  domain: "classrooms" | "courses" | "lessons" | "homework" | "quizzes" | "analytics" | "dashboard";
  metricKey: string;
  permissionScopeHash: string;
  configVersion?: number;
}): string {
  const prefix = lmsCachePrefix(input.environment, input.schoolId);
  const branchScope =
    input.branchScope === "all" ? "all" : uuidSchema.parse(input.branchScope).toLowerCase();
  const domain = z
    .enum(["classrooms", "courses", "lessons", "homework", "quizzes", "analytics", "dashboard"])
    .parse(input.domain);
  const metricKey = z
    .string()
    .regex(/^[a-z0-9._:-]{1,80}$/i)
    .parse(input.metricKey);
  const permissionScopeHash = z
    .string()
    .regex(/^[a-f0-9]{8,64}$/i)
    .parse(input.permissionScopeHash);
  const configVersion = input.configVersion ?? 1;
  if (!Number.isSafeInteger(configVersion) || configVersion < 1) {
    throw new RangeError("LMS cache config version must be a positive safe integer");
  }
  return `${prefix}v${configVersion}:${domain}:${branchScope}:${permissionScopeHash}:${metricKey}`;
}

export async function invalidateSchoolLmsCache(
  redis: RedisCacheClient & {
    scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
    del(...keys: string[]): Promise<number>;
  },
  environment: "development" | "test" | "production",
  schoolId: string,
): Promise<number> {
  const prefix = lmsCachePrefix(environment, schoolId);
  if (typeof redis.scan !== "function") {
    return 0;
  }
  let cursor = "0";
  let deleted = 0;
  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${prefix}*`, "COUNT", "100");
    cursor = nextCursor;
    if (keys.length > 0) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== "0");
  return deleted;
}

export function communicationCachePrefix(
  environment: "development" | "test" | "production",
  schoolId: string,
): string {
  const safeSchoolId = uuidSchema.parse(schoolId).toLowerCase();
  return `arclivo:${environment}:comm:${safeSchoolId}:`;
}

export function communicationCacheKey(input: {
  environment: "development" | "test" | "production";
  schoolId: string;
  branchScope: string;
  domain:
    "providers" | "templates" | "campaigns" | "inbox" | "announcements" | "dashboard" | "budgets";
  metricKey: string;
  permissionScopeHash: string;
  configVersion?: number;
}): string {
  const prefix = communicationCachePrefix(input.environment, input.schoolId);
  const branchScope =
    input.branchScope === "all" ? "all" : uuidSchema.parse(input.branchScope).toLowerCase();
  const domain = z
    .enum(["providers", "templates", "campaigns", "inbox", "announcements", "dashboard", "budgets"])
    .parse(input.domain);
  const metricKey = z
    .string()
    .regex(/^[a-z0-9._:-]{1,80}$/i)
    .parse(input.metricKey);
  const permissionScopeHash = z
    .string()
    .regex(/^[a-f0-9]{8,64}$/i)
    .parse(input.permissionScopeHash);
  const configVersion = input.configVersion ?? 1;
  if (!Number.isSafeInteger(configVersion) || configVersion < 1) {
    throw new RangeError("Communication cache config version must be a positive safe integer");
  }
  return `${prefix}v${configVersion}:${domain}:${branchScope}:${permissionScopeHash}:${metricKey}`;
}

export async function invalidateSchoolCommunicationCache(
  redis: RedisCacheClient & {
    scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
    del(...keys: string[]): Promise<number>;
  },
  environment: "development" | "test" | "production",
  schoolId: string,
): Promise<number> {
  const prefix = communicationCachePrefix(environment, schoolId);
  if (typeof redis.scan !== "function") {
    return 0;
  }
  let cursor = "0";
  let deleted = 0;
  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${prefix}*`, "COUNT", "100");
    cursor = nextCursor;
    if (keys.length > 0) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== "0");
  return deleted;
}

export function automationCachePrefix(
  environment: "development" | "test" | "production",
  schoolId: string,
): string {
  const safeSchoolId = uuidSchema.parse(schoolId).toLowerCase();
  return `arclivo:${environment}:auto:${safeSchoolId}:`;
}

export function automationCacheKey(input: {
  environment: "development" | "test" | "production";
  schoolId: string;
  branchScope: string;
  domain:
    "workflows" | "templates" | "executions" | "schedules" | "approvals" | "analytics" | "limits";
  metricKey: string;
  permissionScopeHash: string;
  configVersion?: number;
}): string {
  const prefix = automationCachePrefix(input.environment, input.schoolId);
  const branchScope =
    input.branchScope === "all" ? "all" : uuidSchema.parse(input.branchScope).toLowerCase();
  const domain = z
    .enum(["workflows", "templates", "executions", "schedules", "approvals", "analytics", "limits"])
    .parse(input.domain);
  const metricKey = z
    .string()
    .regex(/^[a-z0-9._:-]{1,80}$/i)
    .parse(input.metricKey);
  const permissionScopeHash = z
    .string()
    .regex(/^[a-f0-9]{8,64}$/i)
    .parse(input.permissionScopeHash);
  const configVersion = input.configVersion ?? 1;
  if (!Number.isSafeInteger(configVersion) || configVersion < 1) {
    throw new RangeError("Automation cache config version must be a positive safe integer");
  }
  return `${prefix}v${configVersion}:${domain}:${branchScope}:${permissionScopeHash}:${metricKey}`;
}

export async function invalidateSchoolAutomationCache(
  redis: RedisCacheClient & {
    scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
    del(...keys: string[]): Promise<number>;
  },
  environment: "development" | "test" | "production",
  schoolId: string,
): Promise<number> {
  const prefix = automationCachePrefix(environment, schoolId);
  if (typeof redis.scan !== "function") {
    return 0;
  }
  let cursor = "0";
  let deleted = 0;
  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${prefix}*`, "COUNT", "100");
    cursor = nextCursor;
    if (keys.length > 0) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== "0");
  return deleted;
}
export function analyticsCachePrefix(
  environment: "development" | "test" | "production",
  schoolId: string,
): string {
  const safeSchoolId = uuidSchema.parse(schoolId).toLowerCase();
  return `arclivo:${environment}:bi:${safeSchoolId}:`;
}

export function analyticsCacheKey(input: {
  environment: "development" | "test" | "production";
  schoolId: string;
  branchScope: string;
  sessionScope: string;
  datasetKey: string;
  metricVersion: number;
  permissionScopeHash: string;
  freshnessVersion?: number;
}): string {
  const prefix = analyticsCachePrefix(input.environment, input.schoolId);
  const branchScope =
    input.branchScope === "all" ? "all" : uuidSchema.parse(input.branchScope).toLowerCase();
  const sessionScope =
    input.sessionScope === "all" ? "all" : uuidSchema.parse(input.sessionScope).toLowerCase();
  const datasetKey = z
    .string()
    .regex(/^[a-z0-9._-]{2,64}$/i)
    .parse(input.datasetKey);
  const permissionScopeHash = z
    .string()
    .regex(/^[a-f0-9]{8,64}$/i)
    .parse(input.permissionScopeHash);
  const freshnessVersion = input.freshnessVersion ?? 1;
  return `${prefix}mv${input.metricVersion}:fv${freshnessVersion}:${datasetKey}:${branchScope}:${sessionScope}:${permissionScopeHash}`;
}

export async function invalidateSchoolAnalyticsCache(
  redis: RedisCacheClient & {
    scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
    del(...keys: string[]): Promise<number>;
  },
  environment: "development" | "test" | "production",
  schoolId: string,
): Promise<number> {
  const prefix = analyticsCachePrefix(environment, schoolId);
  if (typeof redis.scan !== "function") {
    return 0;
  }
  let cursor = "0";
  let deleted = 0;
  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${prefix}*`, "COUNT", "100");
    cursor = nextCursor;
    if (keys.length > 0) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== "0");
  return deleted;
}
