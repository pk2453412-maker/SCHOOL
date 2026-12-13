import { ChevronRight, Home } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <li className="shrink-0">
          <a href="/" aria-label="Home" className="rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <Home aria-hidden="true" size={14} />
          </a>
        </li>
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
            <ChevronRight aria-hidden="true" className="size-3 shrink-0" />
            {item.href && index < items.length - 1 ? (
              <a href={item.href} className="truncate hover:text-foreground">{item.label}</a>
            ) : (
              <span aria-current="page" className="truncate font-medium text-foreground">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
