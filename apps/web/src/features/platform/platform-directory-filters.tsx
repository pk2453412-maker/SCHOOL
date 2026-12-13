import { Button, Input, NativeSelect } from "@arclivo/ui";
import type { ReactNode } from "react";

export function PlatformDirectoryFilters({
  search,
  children,
}: {
  search?: string;
  children?: ReactNode;
}) {
  return (
    <form method="get" className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-end">
      <div className="w-full sm:max-w-sm">
        <label htmlFor="directory-search" className="mb-1.5 block text-sm font-medium">Search</label>
        <Input id="directory-search" name="search" defaultValue={search} placeholder="Search records" maxLength={100} />
      </div>
      {children}
      <input type="hidden" name="page" value="0" />
      <input type="hidden" name="pageSize" value="20" />
      <Button type="submit" variant="outline">Apply filters</Button>
    </form>
  );
}

export function DirectorySelect({
  id,
  label,
  name,
  defaultValue,
  options,
}: {
  id: string;
  label: string;
  name: string;
  defaultValue?: string;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="w-full sm:max-w-52">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <NativeSelect id={id} name={name} defaultValue={defaultValue ?? ""}>
        <option value="">All</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </NativeSelect>
    </div>
  );
}
