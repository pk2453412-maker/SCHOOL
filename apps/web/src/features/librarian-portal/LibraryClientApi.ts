export type LibraryRecord = {
  id: string;
  code: string;
  currencyCode?: string;
  schoolDate?: string;
  timezone?: string;
  name: string;
  branchId: string | null;
};

type ApiEnvelope<T> = {
  data?: T;
  error?: { message?: string; code?: string };
};

export async function libraryFetch<T>(
  path: string,
  options?: { method?: string; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  const response = await fetch(path, {
    method: options?.method ?? "GET",
    headers: options?.body !== undefined ? { "content-type": "application/json" } : undefined,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options?.signal,
  });
  const json = (await response.json().catch(() => ({}))) as ApiEnvelope<T>;
  if (!response.ok) {
    throw new Error(json.error?.message ?? "The library request could not be completed.");
  }
  return json.data as T;
}

export async function downloadLibraryFile(
  path: string,
  fallbackFilename: string,
  options?: { method?: string; body?: unknown },
): Promise<void> {
  const response = await fetch(path, {
    method: options?.method ?? "GET",
    headers: options?.body !== undefined ? { "content-type": "application/json" } : undefined,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as ApiEnvelope<never>;
    throw new Error(err.error?.message ?? "File export failed.");
  }
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = match?.[1] ?? fallbackFilename;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function formatMinorCurrency(amountMinor: string | number | bigint, currencyCode = "INR", locale = "en-IN"): string {
  try {
    const fmt = new Intl.NumberFormat(locale, { style: "currency", currency: currencyCode });
    const digits = fmt.resolvedOptions().maximumFractionDigits ?? 2;
    const base = 10 ** digits;
    return fmt.format(Number(BigInt(amountMinor)) / base);
  } catch {
    return `${String(amountMinor)} ${currencyCode}`;
  }
}

export function formatShortDate(iso: string | null | undefined, locale = "en-IN"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}
