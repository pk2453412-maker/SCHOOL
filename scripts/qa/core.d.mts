export const QA_ACKNOWLEDGEMENT: string;
export const QA_DATABASE_MARKER: string;
export const QA_TEST_TYPES: readonly string[];
export function normalizeVitestStatus(status: string): "passed" | "skipped" | "failed";

export type QaEnvironmentResult = { safe: boolean; errors: string[] };

export function validateQaEnvironment(
  env?: Record<string, string | undefined>,
  options?: {
    cwd?: string;
    requireDatabase?: boolean;
    requireRedis?: boolean;
    requireApplication?: boolean;
    requireStorage?: boolean;
  },
): QaEnvironmentResult;

export function verifyPostgresIsolation(env?: Record<string, string | undefined>): Promise<{
  safe: boolean;
  errors?: string[];
  databaseName?: string;
  loginName?: string;
  serverAddress?: string | null;
  marker?: string;
}>;

export function ensureQaStorageRoot(
  env?: Record<string, string | undefined>,
  cwd?: string,
): Promise<{ safe: boolean; errors?: string[]; path?: string }>;

export function routeFromAppFile(
  filePath: string,
  appRoot: string,
): {
  route: string;
  kind: "PAGE" | "API";
  sourceFile: string;
  routeGroups: string[];
} | null;
export function routePatternMatches(routePattern: string, pathname: string): boolean;

export function discoverRoutes(cwd?: string): Promise<
  Array<{
    route: string;
    kind: "PAGE" | "API";
    sourceFile: string;
    routeGroups: string[];
    methods?: string[];
  }>
>;

export function discoverRoleRegistry(cwd?: string): Promise<
  Array<{
    key: string;
    displayName: string;
    context: "PLATFORM" | "SCHOOL";
    grants: Array<{ permission: string; scope: string }>;
  }>
>;

export function discoverTests(cwd?: string): Promise<
  Array<{
    file: string;
    framework: string;
    testType: string;
    requiredEnvironmentVariables: string[];
    latestResult: string;
    skippedTests: boolean;
  }>
>;

export function stableRouteFeatureId(route: { route: string; kind: "PAGE" | "API" }): string;
export function readQaConfigFiles(cwd?: string): Promise<Record<string, string>>;
export function writeJsonFile(filePath: string, value: unknown): Promise<void>;
export const workspaceRoot: string;
