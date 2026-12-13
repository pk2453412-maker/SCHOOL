"use client";

import { useEffect, useMemo, useState } from "react";
import { navigationIconRegistry, type NavigationIcon } from "./navigation";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "../primitives/command";

export type CommandPaletteItem =
  | {
      id: string;
      label: string;
      group: string;
      href: string;
      icon?: NavigationIcon;
      keywords?: string;
      action?: never;
    }
  | {
      id: string;
      label: string;
      group: string;
      action(): void;
      icon?: NavigationIcon;
      keywords?: string;
      href?: never;
    };

export function CommandPalette({
  items,
  open,
  onOpenChange,
}: {
  items: CommandPaletteItem[];
  open: boolean;
  onOpenChange(open: boolean): void;
}) {
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const groups = useMemo(
    () => Array.from(new Set(items.map((item) => item.group))),
    [items],
  );
  const recentItems = recentIds
    .map((id) => items.find((item) => item.id === id))
    .filter((item): item is CommandPaletteItem => Boolean(item));

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [onOpenChange]);

  const activate = (item: CommandPaletteItem) => {
    setRecentIds((current) => [item.id, ...current.filter((id) => id !== item.id)].slice(0, 5));
    onOpenChange(false);
    if (item.href !== undefined) {
      window.location.assign(item.href);
    } else if (typeof item.action === "function") {
      item.action();
    } else {
      throw new Error("Command items must provide a navigation target or an action.");
    }
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <Command label="Search Arclivo">
        <CommandInput placeholder="Search pages and actions..." aria-label="Search pages and actions" />
        <CommandList>
          <CommandEmpty>No matching pages or actions.</CommandEmpty>
          {recentItems.length > 0 && (
            <CommandGroup heading="Recent">
              {recentItems.map((item) => (
                <PaletteItem key={`recent-${item.id}`} item={item} onActivate={activate} />
              ))}
            </CommandGroup>
          )}
          {groups.map((group) => (
            <CommandGroup key={group} heading={group}>
              {items.filter((item) => item.group === group).map((item) => (
                <PaletteItem key={item.id} item={item} onActivate={activate} />
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}

function PaletteItem({
  item,
  onActivate,
}: {
  item: CommandPaletteItem;
  onActivate(item: CommandPaletteItem): void;
}) {
  const Icon = item.icon ? navigationIconRegistry[item.icon] : undefined;
  return (
    <CommandItem value={`${item.label} ${item.keywords ?? ""}`} onSelect={() => onActivate(item)}>
      {Icon && <Icon aria-hidden="true" className="size-4 text-muted-foreground" />}
      <span>{item.label}</span>
    </CommandItem>
  );
}
