export type StorageTerms = {
  baseGiB: number | null;
  bonusGiB: number;
  bonusUntil: string | null;
};

export const defaultStorageTerms: StorageTerms = { baseGiB: null, bonusGiB: 0, bonusUntil: null };
export const maxSchoolGiB = 1_000_000;
const gib = 1024n ** 3n;

// The displayed end date is inclusive, including its final second in UTC.
export function storageAllowance(
  planBytes: string | null | undefined,
  terms: StorageTerms,
  eligible: boolean,
  today: string,
  paidGiB = 0,
) {
  const base = terms.baseGiB === null ? planBytes : String(BigInt(terms.baseGiB) * gib);
  const bonus = terms.bonusUntil && terms.bonusUntil >= today ? terms.bonusGiB : 0;
  if (!eligible) return "0";
  if (base == null) return base;
  return String(BigInt(base) + (BigInt(bonus) + BigInt(paidGiB)) * gib);
}

export function storageSize(bytes: string | null | undefined) {
  if (bytes === null) return "Unlimited";
  if (bytes === undefined) return "Not configured";
  let value = Number(bytes);
  const units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB", "EiB"];
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return Number(value.toFixed(2)) + " " + units[i];
}

export function storageBalance(
  usedBytes: string,
  reservedBytes: string,
  limitBytes: string | null | undefined,
  eligible: boolean,
) {
  const allocated = BigInt(usedBytes) + BigInt(reservedBytes);
  const limit = limitBytes == null ? null : BigInt(limitBytes);
  const remaining = limit === null ? null : limit > allocated ? String(limit - allocated) : "0";
  const percent =
    limit === null
      ? null
      : limit === 0n || allocated >= limit
        ? 100
        : Number((allocated * 100n) / limit);
  const warning = !eligible
    ? "Uploads paused until the subscription is active."
    : limitBytes === undefined
      ? "Storage limit missing. Contact the platform administrator."
      : limit === null
        ? null
        : allocated > limit
          ? storageSize(String(allocated - limit)) + " over the limit. New uploads are paused."
          : allocated === limit
            ? "No space left. Free space or request more storage."
            : percent! >= 95
              ? "Almost full. Free space now to keep uploads working."
              : percent! >= 90
                ? "Space is running low. Request more storage soon."
                : percent! >= 80
                  ? "Storage is at least 80% full. Review large files."
                  : null;
  return { remainingBytes: remaining, percent, warning };
}

export type PaidStoragePack = {
  key: string;
  name: string;
  quantity: number;
  gib: number;
  recurring: boolean;
  expiresAt: string;
};

export type SchoolStorageSummary = ReturnType<typeof storageBalance> & {
  paidGiB?: number;
  paidPacks?: PaidStoragePack[];
  terms: StorageTerms;
  planBytes?: string | null;
  limitBytes?: string | null;
  eligible: boolean;
  today: string;
  usedBytes: string;
  reservedBytes: string;
  categories: { name: string; bytes: string; count: number }[];
};
