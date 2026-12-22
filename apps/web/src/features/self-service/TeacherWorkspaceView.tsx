import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  MessageSquare,
  NotebookPen,
  Users,
} from "lucide-react";
import { TeacherClassroomsPanel } from "./TeacherClassroomsPanel";

const sections = [
  {
    title: "Timetable",
    description: "View your teaching schedule and upcoming periods.",
    href: "/portal/timetable",
    icon: CalendarDays,
  },
  {
    title: "Homework & submissions",
    description: "Create assignments and review student work.",
    href: "/portal/lms/homework",
    icon: NotebookPen,
  },
  {
    title: "Study materials",
    description: "Manage classroom learning resources.",
    href: "/portal/learning-materials",
    icon: BookOpen,
  },
  {
    title: "Lesson plans",
    description: "Plan lessons and track teaching progress.",
    href: "/portal/lms/lesson-plans",
    icon: ClipboardCheck,
  },
  {
    title: "Exams & marks",
    description: "Open assigned assessment and marks workflows.",
    href: "/portal/marks-entry",
    icon: GraduationCap,
  },
  {
    title: "Messages & notices",
    description: "Reach families and read school announcements.",
    href: "/portal/messages",
    icon: MessageSquare,
  },
] as const;

export function TeacherWorkspaceView() {
  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-sm">Teaching</p>
          <h1 className="text-2xl font-semibold tracking-tight">Teacher workspace</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Your assigned classrooms and everyday teaching tools.
          </p>
        </div>
        <Link
          className="border-border hover:bg-muted inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium"
          href="#assigned-classes"
        >
          <Users className="size-4" /> My classes <ArrowUpRight className="size-4" />
        </Link>
      </header>
      <section aria-label="Teaching tools" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map(({ title, description, href, icon: Icon }) => (
          <Link
            key={title}
            href={href}
            className="border-border hover:border-primary/50 group flex min-h-28 items-start gap-3 rounded-lg border bg-card p-4 transition-colors"
          >
            <span className="bg-primary/10 text-primary rounded-md p-2">
              <Icon aria-hidden="true" className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2 font-medium">
                {title}
                <ArrowUpRight aria-hidden="true" className="text-muted-foreground size-4" />
              </span>
              <span className="text-muted-foreground mt-1 block text-sm">{description}</span>
            </span>
          </Link>
        ))}
      </section>
      <section id="assigned-classes" aria-label="Assigned classes">
        <h2 className="mb-3 text-lg font-semibold">My classes &amp; attendance</h2>
        <TeacherClassroomsPanel />
      </section>
    </main>
  );
}
