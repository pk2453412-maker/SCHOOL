"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, Search, Users } from "lucide-react";
import { ALL_TEACHER_NAV_GROUPS } from "../teacher-portal-config";
import { teacherWebApi, type TeacherStudentsResponse } from "../TeacherClientApi";
import { TeacherPageHeader, TeacherSection, useTeacherT } from "../TeacherPrimitives";

export function TeacherSearchView() {
  const { t } = useTeacherT();
  const [query, setQuery] = useState("");
  const [students, setStudents] = useState<TeacherStudentsResponse["students"]>([]);
  const [searching, setSearching] = useState(false);

  const q = query.trim().toLowerCase();

  useEffect(() => {
    const controller = new AbortController();
    if (q.length < 2) {
      void Promise.resolve().then(() => {
        if (!controller.signal.aborted) setStudents([]);
      });
      return () => controller.abort();
    }
    const timer = window.setTimeout(() => {
      setSearching(true);
      void teacherWebApi
        .students({ q }, controller.signal)
        .then((res) => setStudents(res.students.slice(0, 12)))
        .catch(() => {
          if (!controller.signal.aborted) setStudents([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  const navMatches = ALL_TEACHER_NAV_GROUPS.flatMap((g) => g.items).filter(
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
        <TeacherSection title={t("My Students")}>
          {searching ? (
            <p className="text-xs text-muted-foreground">{t("Loading...")}</p>
          ) : students.length === 0 ? (
            <p className="text-xs text-muted-foreground">No matching assigned students found.</p>
          ) : (
            <div data-slot="surface" className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card">
              {students.map((st) => (
                <Link
                  key={st.id}
                  href={`/portal/teacher/students/${st.id}`}
                  className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Users className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{st.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {st.className}
                        {st.sectionName ? ` · ${st.sectionName}` : ""} · {st.admissionNumber}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              ))}
            </div>
          )}
        </TeacherSection>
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
