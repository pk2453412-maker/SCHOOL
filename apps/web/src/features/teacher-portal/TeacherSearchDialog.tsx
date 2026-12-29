"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  FileSpreadsheet,
  Megaphone,
  Search,
  Users,
  X,
} from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { Dialog, DialogContent, DialogTitle } from "@arclivo/ui";
import type { TeacherShellContext } from "./teacher-portal-config";
import { resolveTeacherNavigationGroups } from "./teacher-portal-config";
import { useTeacherT } from "./TeacherPrimitives";

interface SearchDialogItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
  category: string;
}

interface SearchApiResponse {
  groups: Array<{
    category: string;
    label: string;
    items: Array<{
      id: string;
      category: string;
      categoryLabel: string;
      title: string;
      subtitle: string;
      href: string;
      badge?: string;
    }>;
  }>;
}

export function TeacherSearchDialog({
  open,
  onOpenChange,
  teacherContext,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  teacherContext?: TeacherShellContext | null;
}) {
  const { t } = useTeacherT();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [remoteItems, setRemoteItems] = useState<SearchDialogItem[]>([]);
  const [loading, setLoading] = useState(false);

  const navItems: SearchDialogItem[] = resolveTeacherNavigationGroups(teacherContext).flatMap((g) =>
    g.items.map((item) => ({
      id: `nav:${item.key}`,
      title: t(item.label),
      subtitle: t(g.label),
      href: item.href,
      badge: "Portal",
      category: "navigation",
    })),
  );

  const needle = query.trim().toLowerCase();

  useEffect(() => {
    if (!open || needle.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      void portalApi
        .get<SearchApiResponse>(
          `/api/v1/school/self-service/teacher/search?q=${encodeURIComponent(query.trim())}&platform=web`,
          { signal: controller.signal },
        )
        .then((res) => {
          if (controller.signal.aborted) return;
          const items = (res.groups ?? [])
            .filter((group) => group.category !== "navigation")
            .flatMap((group) =>
              group.items.map((item) => ({
                id: item.id,
                title: item.title,
                subtitle: item.subtitle,
                href: item.href,
                badge: item.badge ?? group.label,
                category: item.category,
              })),
            );
          setRemoteItems(items);
        })
        .catch(() => {
          if (!controller.signal.aborted) setRemoteItems([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, needle, query]);

  const matchingNav = navItems
    .filter(
      (item) =>
        !needle ||
        item.title.toLowerCase().includes(needle) ||
        item.subtitle.toLowerCase().includes(needle),
    )
    .slice(0, needle ? 6 : 8);

  const visibleRemote = open && needle.length >= 2 ? remoteItems : [];
  const results = needle.length >= 2 ? [...matchingNav, ...visibleRemote] : matchingNav;

  const navigate = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  const CategoryIcon = (category: string) => {
    if (category === "students") return Users;
    if (category === "examinations") return FileSpreadsheet;
    if (category === "communication" || category === "notices") return Megaphone;
    if (category === "classes" || category === "lms") return BookOpen;
    return ArrowRight;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="teacher-theme max-w-lg gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">{t("Search teaching workspace")}</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) {
                e.preventDefault();
                navigate(results[0].href);
              }
            }}
            placeholder={t("Search portal...")}
            aria-label={t("Search teaching workspace")}
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {loading ? (
            <p className="px-3 py-4 text-xs text-muted-foreground">{t("Loading...")}</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {t("No matching items found.")}
            </p>
          ) : (
            <ul className="space-y-0.5">
              {results.map((item) => {
                const Icon = CategoryIcon(item.category);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => navigate(item.href)}
                      className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--accent-foreground)]">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {item.title}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {item.subtitle}
                        </span>
                      </span>
                      {item.badge ? (
                        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {t(item.badge)}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
          <span>{t("Search teaching workspace")}</span>
          <button
            type="button"
            onClick={() => navigate("/portal/teacher/search")}
            className="font-medium text-primary hover:underline"
          >
            {t("View All")} →
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
