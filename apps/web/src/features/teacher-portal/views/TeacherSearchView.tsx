"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, Search, Users } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import {
  resolveTeacherNavigationGroups,
  type TeacherShellContext,
} from "../teacher-portal-config";
import { TeacherPageHeader, TeacherSection, useTeacherT } from "../TeacherPrimitives";

interface TeacherSearchApiResult {
  groups: Array<{
    category: string;
    label: string;
    items: Array<{
      id: string;
      category: string;
      title: string;
      subtitle: string;
      href: string;
      badge?: string;
    }>;
  }>;
}

export function TeacherSearchView({
  teacherContext = null,
}: {
  teacherContext?: TeacherShellContext | null;
}) {
  const { t } = useTeacherT();
  const [query, setQuery] = useState("");
  const [remoteGroups, setRemoteGroups] = useState<TeacherSearchApiResult["groups"]>([]);
  const [searching, setSearching] = useState(false);

  const q = query.trim().toLowerCase();

  useEffect(() => {
    const controller = new AbortController();
    if (q.length < 2) {
      void Promise.resolve().then(() => {
        if (!controller.signal.aborted) {
          setRemoteGroups([]);
          setSearching(false);
        }
      });
      return () => controller.abort();
    }
    const timer = window.setTimeout(() => {
      setSearching(true);
      void portalApi
        .get<TeacherSearchApiResult>(
          `/api/v1/school/self-service/teacher/search?q=${encodeURIComponent(query.trim())}&platform=web`,
          { signal: controller.signal },
        )
        .then((res) => {
          if (!controller.signal.aborted) {
            setRemoteGroups((res.groups ?? []).filter((g) => g.category !== "navigation"));
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setRemoteGroups([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [q, query]);

  const navMatches = resolveTeacherNavigationGroups(teacherContext)
    .flatMap((g) => g.items)
    .filter(
      (item) => !q || item.label.toLowerCase().includes(q) || t(item.label).toLowerCase().includes(q),
    );

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Search teaching workspace")}
        subtitle="Find your assigned students, classes, tasks, and teaching tools"
      />

      <div className="relative max-w-lg">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
          placeholder="Search students, classes, homework, marks..."
          aria-label={t("Search teaching workspace")}
          className="w-full rounded-md border border-border bg-background py-2.5 pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
      </div>

      {q.length >= 2 ? (
        searching ? (
          <p className="text-xs text-muted-foreground">{t("Loading...")}</p>
        ) : remoteGroups.length === 0 ? (
          <p className="text-xs text-muted-foreground">No matching assigned students, classes, or records found.</p>
        ) : (
          <div className="space-y-5">
            {remoteGroups.map((group) => (
              <TeacherSection key={group.category} title={t(group.label)}>
                <div data-slot="surface" className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card">
                  {group.items.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/40"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {group.category === "students" ? (
                          <Users className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        ) : (
                          <BookOpen className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                          <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
                        </div>
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </TeacherSection>
            ))}
          </div>
        )
      ) : null}

      <TeacherSection title="Teaching Tools & Pages">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {navMatches.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              data-slot="surface"
              className="flex items-center justify-between gap-2 rounded-[10px] border border-border bg-card px-4 py-3 text-sm font-medium text-foreground hover:border-primary/40 hover:bg-muted/30"
            >
              <span className="flex items-center gap-2 truncate">
                <BookOpen className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{t(item.label)}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </TeacherSection>
    </div>
  );
}
