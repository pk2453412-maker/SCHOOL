"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "../primitives/badge";
import { Button } from "../button";
import { DateRangePicker } from "../primitives/date-picker";
import { NativeSelect } from "../primitives/select";
import { SearchInput } from "./search-input";
import type { DateRange } from "react-day-picker";

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterBarProps {
  searchValue: string;
  onSearchChange(value: string): void;
  onSearch?(value: string): void;
  searchPlaceholder?: string;
  children?: ReactNode;
  className?: string;
}

export function FilterBar({
  searchValue,
  onSearchChange,
  onSearch,
  searchPlaceholder = "Search records",
  children,
  className,
}: FilterBarProps) {
  return (
    <div className={className ?? "flex flex-col gap-3 sm:flex-row sm:items-center"}>
      <SearchInput
        value={searchValue}
        onValueChange={onSearchChange}
        onSearch={onSearch}
        placeholder={searchPlaceholder}
        className="sm:max-w-xs"
      />
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function FilterDropdown({
  label,
  value,
  options,
  onChange,
  allLabel = "All",
}: {
  label: string;
  value: string;
  options: FilterOption[];
  onChange(value: string): void;
  allLabel?: string;
}) {
  return (
    <NativeSelect
      aria-label={label}
      value={value}
      className="w-full sm:w-auto"
      onChange={(event) => onChange(event.currentTarget.value)}
    >
      <option value="">{allLabel} {label.toLowerCase()}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </NativeSelect>
  );
}

export function MultiSelectFilter({
  label,
  values,
  options,
  onChange,
}: {
  label: string;
  values: string[];
  options: FilterOption[];
  onChange(values: string[]): void;
}) {
  return (
    <NativeSelect
      multiple
      aria-label={label}
      value={values}
      className="h-auto min-h-9 min-w-36 py-1"
      onChange={(event) =>
        onChange(Array.from(event.currentTarget.selectedOptions, (option) => option.value))
      }
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </NativeSelect>
  );
}

export function DateRangeFilter({
  value,
  onChange,
}: {
  value?: DateRange;
  onChange(value: DateRange | undefined): void;
}) {
  return <DateRangePicker value={value} onChange={onChange} />;
}

export interface ActiveFilter {
  id: string;
  label: string;
  value: string;
}

export function ActiveFilterChips({
  filters,
  onRemove,
}: {
  filters: ActiveFilter[];
  onRemove(id: string): void;
}) {
  if (filters.length === 0) return null;

  return (
    <ul className="flex flex-wrap gap-2" aria-label="Active filters">
      {filters.map((filter) => (
        <li key={filter.id}>
          <Badge variant="outline" className="gap-1.5 py-1">
            <span className="text-muted-foreground">{filter.label}:</span> {filter.value}
            <button
              type="button"
              aria-label={`Remove ${filter.label} filter`}
              onClick={() => onRemove(filter.id)}
              className="ml-0.5 rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden="true" size={12} />
            </button>
          </Badge>
        </li>
      ))}
    </ul>
  );
}

export function ClearFiltersButton({
  onClear,
  disabled,
}: {
  onClear(): void;
  disabled?: boolean;
}) {
  return (
    <Button variant="ghost" size="sm" onClick={onClear} disabled={disabled}>
      Clear filters
    </Button>
  );
}

export function StatusFilter(props: {
  value: string;
  options: FilterOption[];
  onChange(value: string): void;
}) {
  return <FilterDropdown label="Status" allLabel="All statuses" {...props} />;
}

export function SortSelector(props: {
  value: string;
  options: FilterOption[];
  onChange(value: string): void;
}) {
  return <FilterDropdown label="Sort by" allLabel="Default sort" {...props} />;
}
