import { ChevronDown, Layers3 } from "lucide-react";
import { NativeSelect } from "../primitives/select";

export interface WorkspaceOption {
  id: string;
  label: string;
}

export interface WorkspaceSwitcherProps {
  label: string;
  options?: WorkspaceOption[];
  value?: string;
  onValueChange?(value: string): void;
  ariaLabel?: string;
}

export function WorkspaceSwitcher({
  label,
  options = [],
  value,
  onValueChange,
  ariaLabel = "Select workspace",
}: WorkspaceSwitcherProps) {
  if (options.length > 1 && onValueChange) {
    return (
      <div className="relative min-w-0">
        <Layers3 aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <NativeSelect
          aria-label={ariaLabel}
          value={value ?? ""}
          className="max-w-48 border-transparent bg-transparent pl-8 pr-7 font-medium hover:bg-muted"
          onChange={(event) => onValueChange(event.currentTarget.value)}
        >
          {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </NativeSelect>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-foreground">
      <Layers3 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate">{label}</span>
    </div>
  );
}

export function BranchSwitcher(props: WorkspaceSwitcherProps) {
  return <WorkspaceSwitcher {...props} ariaLabel="Select branch" />;
}

export function AcademicSessionSwitcher(props: WorkspaceSwitcherProps) {
  return <WorkspaceSwitcher {...props} ariaLabel="Select academic session" />;
}
