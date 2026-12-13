import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "../button";

export interface PaginationProps {
  page: number;
  pageCount: number;
  onPageChange(page: number): void;
  className?: string;
}

export function Pagination({ page, pageCount, onPageChange, className }: PaginationProps) {
  const currentPage = Math.max(1, Math.min(page, pageCount));

  return (
    <nav aria-label="Pagination" className={`flex items-center justify-between gap-3 ${className ?? ""}`}>
      <Button
        variant="outline"
        size="sm"
        leadingIcon={<ArrowLeft aria-hidden="true" size={14} />}
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
      >
        Previous
      </Button>
      <span className="text-xs text-muted-foreground" aria-live="polite">
        Page {currentPage} of {Math.max(pageCount, 1)}
      </span>
      <Button
        variant="outline"
        size="sm"
        trailingIcon={<ArrowRight aria-hidden="true" size={14} />}
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= pageCount}
      >
        Next
      </Button>
    </nav>
  );
}
