"use client";

import Link from "next/link";
import { BookOpen, ClipboardCheck, FileText, GraduationCap, HardDrive, Layers, MessageSquare, Sparkles } from "lucide-react";
import { Badge, BarChartWidget, Button, Card, CardContent, CardHeader, CardTitle, DashboardGrid, InlineAlert, MetricCard } from "@arclivo/ui";
import { formatStorageBytes } from "./formatters";

export interface LmsOverviewData {
  accessMode: string;
  classroomsCount: number;
  coursesCount: number;
  publishedLessonsCount: number;
  materialsCount: number;
  assignmentsCount: number;
  quizzesCount: number;
  pendingGradingCount: number;
  lmsStorageUsedBytes: number;
}

export function LMSDashboard({
  overview,
  simulations,
}: {
  overview: LmsOverviewData;
  simulations?: Array<{ schoolName: string; boardPattern: string; coursesPublished: number; quizzesCreated: number }>;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Digital Classroom, Homework &amp; LMS Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Unified academic courses, block lessons, private study materials, rubric assignments, and server-timed quizzes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/portal/lms/homework">
            <Button size="sm">Assign Homework</Button>
          </Link>
          <Link href="/portal/lms/quizzes">
            <Button size="sm" variant="outline">
              Quiz Builder
            </Button>
          </Link>
          <Link href="/portal/lms/submissions">
            <Button size="sm" variant="outline">
              Review Queue
            </Button>
          </Link>
        </div>
      </div>

      <DashboardGrid>
        <MetricCard
          title="Digital Classrooms"
          value={overview.classroomsCount}
          description="Section & elective groups"
          icon={Layers}
        />
        <MetricCard
          title="Published Lessons"
          value={overview.publishedLessonsCount}
          description={`${overview.coursesCount} courses active`}
          icon={BookOpen}
        />
        <MetricCard
          title="Homework & Assignments"
          value={overview.assignmentsCount}
          description={`${overview.pendingGradingCount} pending review`}
          icon={ClipboardCheck}
        />
        <MetricCard
          title="Private VPS Storage"
          value={formatStorageBytes(overview.lmsStorageUsedBytes)}
          description={`${overview.materialsCount} materials · ${overview.quizzesCount} quizzes`}
          icon={HardDrive}
        />
      </DashboardGrid>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-4 w-4 text-sky-600" />
              LMS Engagement Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarChartWidget
              label="LMS volume"
              data={[
                { label: "Classrooms", value: overview.classroomsCount },
                { label: "Courses", value: overview.coursesCount },
                { label: "Lessons", value: overview.publishedLessonsCount },
                { label: "Materials", value: overview.materialsCount },
                { label: "Assignments", value: overview.assignmentsCount },
                { label: "Quizzes", value: overview.quizzesCount },
              ]}
              xKey="label"
              series={[{ key: "value", label: "Count", color: "#0284c7" }]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              Quick Workspace Launchers
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
            {[
              { href: "/portal/lms/classrooms", label: "Digital Classrooms", icon: Layers },
              { href: "/portal/lms/syllabus", label: "Syllabus Tracker", icon: BookOpen },
              { href: "/portal/lms/materials", label: "Private Study Vault", icon: FileText },
              { href: "/portal/lms/discussions", label: "Moderated Doubts", icon: MessageSquare },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Icon className="h-4 w-4 text-slate-500" />
                  {item.label}
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {simulations && simulations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Multi-School Tenant Simulation Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {simulations.map((sim) => (
              <div key={sim.schoolName} className="flex flex-wrap items-center justify-between rounded-md border p-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{sim.schoolName}</p>
                  <p className="text-xs text-slate-500">{sim.boardPattern}</p>
                </div>
                <div className="flex gap-2">
                  <Badge variant="outline">{sim.coursesPublished} Courses</Badge>
                  <Badge variant="outline">{sim.quizzesCreated} Quizzes</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <InlineAlert variant="info" title="Security & Privacy Isolation">
        Quiz answer keys remain strictly server-side, video playback streams via HTTP Range chunks inside private VPS storage, and LMS internal assessments never overwrite locked examination marks.
      </InlineAlert>
    </div>
  );
}
