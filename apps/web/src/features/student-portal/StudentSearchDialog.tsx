"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BookOpen, ClipboardList, Compass, FileText, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import type { StudentNavGroup } from "./student-portal-config";
import { useStudentT } from "./StudentPrimitives";

interface SearchResultItem {
  id: string;
  category: "Pages" | "Subjects" | "Homework" | "Resources" | "Notices" | "Examinations" | "Documents";
  title: string;
  subtitle?: string;
  href: string;
}

export function StudentSearchDialog({
  open,
  onOpenChange,
  groups,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: StudentNavGroup[];
}) {
  const { t } = useStudentT();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [dynamicItems, setDynamicItems] = useState<SearchResultItem[]>([]);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open || loadedOnce) return;
    const controller = new AbortController();
    void Promise.resolve().then(() => setLoading(true));

    Promise.allSettled([
      portalApi.get<{
        subjects?: Array<{ id: string; name: string; code?: string | null }>;
        materials?: Array<{ id: string; title: string; subjectName?: string | null }>;
      }>("/api/v1/school/self-service/student/academics", { signal: controller.signal }),
      portalApi.get<{
        assignments?: Array<{ id: string; title: string; subject?: { name: string } | null }>;
      }>("/api/v1/school/self-service/student/homework", { signal: controller.signal }),
      portalApi.get<{
        notices?: Array<{ id: string; title: string; category?: string | null }>;
      }>("/api/v1/school/self-service/student/notices", { signal: controller.signal }),
      portalApi.get<{
        examinations?: Array<{ id: string; name: string; termName?: string | null }>;
      }>("/api/v1/school/self-service/student/examinations", { signal: controller.signal }),
      portalApi.get<{
        documents?: Array<{ id: string; title: string; category?: string | null }>;
      }>("/api/v1/school/self-service/student/documents", { signal: controller.signal }),
    ])
      .then(([acadRes, hwRes, noticeRes, examRes, docRes]) => {
        if (controller.signal.aborted) return;
        const collected: SearchResultItem[] = [];
        if (acadRes.status === "fulfilled") {
          for (const sub of acadRes.value.subjects ?? []) {
            collected.push({
              id: `sub-${sub.id}`,
              category: "Subjects",
              title: sub.name,
              subtitle: sub.code ?? undefined,
              href: `/portal/student/subjects/${encodeURIComponent(sub.id)}`,
            });
          }
          for (const mat of acadRes.value.materials ?? []) {
            collected.push({
              id: `mat-${mat.id}`,
              category: "Resources",
              title: mat.title,
              subtitle: mat.subjectName ?? undefined,
              href: "/portal/student/learning",
            });
          }
        }
        if (hwRes.status === "fulfilled") {
          for (const hw of hwRes.value.assignments ?? []) {
            collected.push({
              id: `hw-${hw.id}`,
              category: "Homework",
              title: hw.title,
              subtitle: hw.subject?.name ?? undefined,
              href: "/portal/student/homework",
            });
          }
        }
        if (noticeRes.status === "fulfilled") {
          for (const notice of (noticeRes.value.notices ?? []).slice(0, 20)) {
            collected.push({
              id: `notice-${notice.id}`,
              category: "Notices",
              title: notice.title,
              subtitle: notice.category ?? undefined,
              href: "/portal/account/notifications",
            });
          }
        }
        if (examRes.status === "fulfilled") {
          for (const exam of examRes.value.examinations ?? []) {
            collected.push({
              id: `exam-${exam.id}`,
              category: "Examinations",
              title: exam.name,
              subtitle: exam.termName ?? undefined,
              href: "/portal/student/examinations",
            });
          }
        }
        if (docRes.status === "fulfilled") {
          for (const doc of (docRes.value.documents ?? []).slice(0, 20)) {
            collected.push({
              id: `doc-${doc.id}`,
              category: "Documents",
              title: doc.title,
              subtitle: doc.category?.replaceAll("_", " ") ?? undefined,
              href: "/portal/student/documents",
            });
          }
        }
        setDynamicItems(collected);
        setLoadedOnce(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [open, loadedOnce]);

  const navItems = useMemo<SearchResultItem[]>(
    () =>
      groups.flatMap((g) =>
        g.items.map((item) => ({
          id: `nav-${item.key}`,
          category: "Pages" as const,
          title: t(item.label),
          subtitle: t(g.label),
          href: item.href,
        })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const combined = [...navItems, ...dynamicItems];
    if (!q) return navItems.slice(0, 8);
    return combined
      .filter((item) =>
        `${item.title} ${item.subtitle ?? ""} ${item.category}`.toLowerCase().includes(q),
      )
      .slice(0, 14);
  }, [query, navItems, dynamicItems]);

  const handleSelect = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  const categoryIcon = (category: SearchResultItem["category"]) => {
    switch (category) {
      case "Subjects":
        return BookOpen;
      case "Homework":
        return ClipboardList;
      case "Resources":
        return FileText;
      case "Notices":
        return Bell;
      default:
        return Compass;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-0 overflow-hidden p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>{t("Search subjects, homework, notices...")}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.currentTarget.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) => Math.min(prev + 1, Math.max(0, results.length - 1)));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) => Math.max(0, prev - 1));
              } else if (e.key === "Enter" && results[selectedIndex]) {
                e.preventDefault();
                handleSelect(results[selectedIndex].href);
              }
            }}
            placeholder={t("Search subjects, homework, notices...")}
            aria-label={t("Search subjects, homework, notices...")}
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>
        <div className="max-h-80 overflow-y-auto p-1.5">
          {loading && dynamicItems.length === 0 ? (
            <p className="px-3 py-4 text-xs text-muted-foreground" role="status">
              Searching your academic records…
            </p>
          ) : null}
          {results.length === 0 && !loading ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              No matching pages, subjects, homework, or notices.
            </p>
          ) : (
            <ul role="listbox" aria-label="Search results" className="space-y-0.5">
              {results.map((item, idx) => {
                const Icon = categoryIcon(item.category);
                const selected = idx === selectedIndex;
                return (
                  <li key={item.id} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => handleSelect(item.href)}
                      className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                        selected ? "bg-[var(--accent)] text-[var(--accent-foreground)]" : "hover:bg-muted"
                      }`}
                    >
                      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-foreground">{item.title}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {item.category}
                          {item.subtitle ? ` · ${item.subtitle}` : ""}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
