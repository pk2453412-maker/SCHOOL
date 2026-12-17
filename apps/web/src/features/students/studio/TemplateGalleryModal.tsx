"use client";

import { useMemo, useState } from "react";
import type { DocumentScene } from "@arclivo/students/studio";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
} from "@arclivo/ui";
import { Check, Search } from "lucide-react";
import { SceneSvgThumbnail } from "./DocumentPreviewCanvas";

export interface TemplateGalleryCardItem {
  key: string;
  name: string;
  subtitle: string;
  category: string;
  orientationLabel: string;
  dimensionsLabel: string;
  badgeText?: string;
  scene: DocumentScene;
}

interface TemplateGalleryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  items: TemplateGalleryCardItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}

export function TemplateGalleryModal({
  open,
  onOpenChange,
  title,
  description,
  items,
  activeKey,
  onSelect,
}: TemplateGalleryModalProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");

  const categories = useMemo(
    () => ["ALL", ...new Set(items.map((item) => item.category))],
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "ALL" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, search, category]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-6xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates..."
              className="pl-8 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={category === cat ? "primary" : "outline"}
                onClick={() => setCategory(cat)}
                className="h-7 px-2.5 text-xs"
              >
                {cat === "ALL" ? `All (${items.length})` : cat}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pt-3">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const isSelected = item.key === activeKey;
              return (
                <div
                  key={item.key}
                  className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                    isSelected
                      ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                      : "border-border bg-card hover:border-primary/40"
                  }`}
                >
                  <div>
                    <div className="mb-3 flex max-h-48 items-center justify-center rounded-lg bg-slate-100 p-3 dark:bg-slate-900">
                      <SceneSvgThumbnail
                        scene={item.scene}
                        className="max-h-42 max-w-full"
                      />
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">{item.name}</h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">{item.subtitle}</p>
                      </div>
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        {item.orientationLabel}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {item.dimensionsLabel}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant={isSelected ? "secondary" : "primary"}
                      onClick={() => {
                        onSelect(item.key);
                        onOpenChange(false);
                      }}
                      className="h-7 gap-1 px-2.5 text-xs"
                    >
                      {isSelected ? <Check className="size-3.5" /> : null}
                      <span>{isSelected ? "Selected" : "Use Template"}</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
