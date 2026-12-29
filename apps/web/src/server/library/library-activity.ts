type Activity = { id: string; issuedAt: Date; returnedAt: Date | null };

export function latestLibraryActivity<T extends Activity>(rows: T[]): T[] {
  const timestamp = (row: T) => (row.returnedAt ?? row.issuedAt).getTime();
  return [...new Map(rows.map((row) => [row.id, row])).values()]
    .sort((a, b) => timestamp(b) - timestamp(a) || b.id.localeCompare(a.id))
    .slice(0, 8);
}
