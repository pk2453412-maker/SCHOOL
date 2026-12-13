export type PlatformSearchParams = Record<string, string | string[] | undefined>;

export function getPlatformQueryInput(
  searchParams: PlatformSearchParams,
  allowedKeys: readonly string[],
): Record<string, string> {
  const input: Record<string, string> = {};
  for (const key of allowedKeys) {
    const value = searchParams[key];
    if (typeof value === "string" && value.trim().length > 0) input[key] = value;
  }
  return input;
}

export function queryStringValue(
  searchParams: PlatformSearchParams,
  key: string,
): string | undefined {
  const value = searchParams[key];
  return typeof value === "string" ? value : undefined;
}
