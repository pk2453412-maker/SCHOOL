import Link from "next/link";

export function PlatformBillingPagination({
  basePath,
  page,
  pageSize,
  total,
}: {
  basePath: string;
  page: number;
  pageSize: number;
  total: number;
}) {
  const href = (number: number) => {
    const [path, search] = basePath.split("?");
    const params = new URLSearchParams(search);
    params.set("page", String(number));
    return path + "?" + params;
  };
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : page * pageSize + 1;
  const last = Math.min((page + 1) * pageSize, total);
  const linkClass = "inline-flex items-center rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <nav aria-label="Billing records pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
      <p className="text-sm text-muted-foreground">
        Showing {first}–{last} of {total} record{total === 1 ? "" : "s"}
      </p>
      <div className="flex items-center gap-2">
        <Link
          aria-disabled={page <= 0}
          className={`${linkClass}${page <= 0 ? " pointer-events-none opacity-50" : ""}`}
          href={href(Math.max(0, page - 1))}
          tabIndex={page <= 0 ? -1 : undefined}
        >
          Previous
        </Link>
        <span className="min-w-20 text-center text-sm tabular-nums text-muted-foreground">
          Page {Math.min(page + 1, totalPages)} / {totalPages}
        </span>
        <Link
          aria-disabled={page + 1 >= totalPages}
          className={`${linkClass}${page + 1 >= totalPages ? " pointer-events-none opacity-50" : ""}`}
          href={href(Math.min(page + 1, totalPages - 1))}
          tabIndex={page + 1 >= totalPages ? -1 : undefined}
        >
          Next
        </Link>
      </div>
    </nav>
  );
}
