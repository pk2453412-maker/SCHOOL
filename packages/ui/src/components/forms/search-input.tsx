"use client";

import { Search, X } from "lucide-react";
import { useEffect } from "react";
import { Input, type InputProps } from "../input";
import { Button } from "../button";
import { useDebouncedValue } from "../../hooks/use-debounced-value";

export interface SearchInputProps extends Omit<InputProps, "onChange" | "value"> {
  value: string;
  onValueChange(value: string): void;
  onSearch?(value: string): void;
  debounceMs?: number;
  clearLabel?: string;
}

export function SearchInput({
  value,
  onValueChange,
  onSearch,
  debounceMs = 250,
  clearLabel = "Clear search",
  ...props
}: SearchInputProps) {
  const debouncedValue = useDebouncedValue(value, debounceMs);

  useEffect(() => {
    onSearch?.(debouncedValue);
  }, [debouncedValue, onSearch]);

  return (
    <div className="relative w-full">
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        {...props}
        type="search"
        value={value}
        className="pl-9 pr-9"
        onChange={(event) => onValueChange(event.currentTarget.value)}
      />
      {value && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={clearLabel}
          className="absolute right-1 top-1/2 size-7 -translate-y-1/2"
          onClick={() => onValueChange("")}
        >
          <X aria-hidden="true" size={14} />
        </Button>
      )}
    </div>
  );
}
