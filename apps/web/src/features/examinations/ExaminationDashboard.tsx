"use client";

import Link from "next/link";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutGrid,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  Badge,
  BarChartWidget,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DashboardGrid,
  InlineAlert,
  MetricCard,
} from "@arclivo/ui";
import { statusBadgeVariant } from "./formatters";
import { ExamControllerExtras } from "./ExamControllerExtras";

export interface ExaminationDashboardSummaryData {
  upcomingExaminations: number;
  scheduledPapers: number;
  marksCompletionPct: number;
  marksSubmissionsPending: number;
  resultsAwaitingApproval: number;
  publishedResultsCount: number;
  recentExaminations: Array<{
    id: string;
    code: string;
    name: string;
    pattern: string;
    status: string;
    startDate: string | Date;
    endDate: string | Date;
    term?: { name: string } | null;
    examType?: { name: string } | null;
    _count?: { examSubjects: number; candidates: number; studentResults: number };
  }>;
}

export function ExaminationDashboard({ summary }: { summary: ExaminationDashboardSummaryData }) {
  const workflowChart = [
    { stage: "Upcoming", count: summary.upcomingExaminations },
    { stage: "Papers", count: summary.scheduledPapers },
    { stage: "Pending Marks", count: summary.marksSubmissionsPending },
    { stage: "Awaiting Appr.", count: summary.resultsAwaitingApproval },
    { stage: "Published", count: summary.publishedResultsCount },
  ];

  const hasAlerts = summary.marksSubmissionsPending > 0 || summary.resultsAwaitingApproval > 0;

  return (
    <div className="space-y-6">
      {hasAlerts && (
        <InlineAlert variant="warning" title="Examination workflow actions awaiting attention">
          {`${summary.marksSubmissionsPending} marks submission(s) pending completion • ${summary.resultsAwaitingApproval} computed result version(s) awaiting executive approval.`}
        </InlineAlert>
      )}

      <DashboardGrid>
        <MetricCard
          title="Upcoming Examinations"
          value={String(summary.upcomingExaminations)}
          description={`${summary.scheduledPapers} scheduled exam papers`}
          icon={CalendarDays}
        />
        <MetricCard
          title="Marks Entry Completion"
          value={`${summary.marksCompletionPct}%`}
          description={`${summary.marksSubmissionsPending} subject batch(es) pending`}
          icon={ClipboardCheck}
        />
        <MetricCard
          title="Awaiting Result Approval"
          value={String(summary.resultsAwaitingApproval)}
          description="Locked submissions computed & ready"
          icon={ShieldAlert}
        />
        <MetricCard
          title="Published Result Releases"
          value={String(summary.publishedResultsCount)}
          description="Immutable official publications"
          icon={CheckCircle2}
        />
      </DashboardGrid>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-border p-4 lg:col-span-2">
          <CardHeader className="px-0 pt-0">
            <CardTitle className="text-base">Examination Pipeline Overview</CardTitle>
          </CardHeader>
          <BarChartWidget
            label="Examination pipeline metrics"
            data={workflowChart}
            xKey="stage"
            series={[{ key: "count", label: "Count", color: "#4f46e5" }]}
          />
        </Card>

        <Card className="border-border p-4">
          <CardHeader className="px-0 pt-0">
            <CardTitle className="text-base">Quick Workspaces</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 px-0">
            <Link href="/portal/examinations/create">
              <Button variant="primary" className="w-full justify-start gap-2">
                <Sparkles className="h-4 w-4" /> Create Examination Wizard
              </Button>
            </Link>
            <Link href="/portal/examinations/schedules/builder">
              <Button variant="outline" className="w-full justify-start gap-2">
                <CalendarDays className="h-4 w-4" /> Schedule Builder &amp; Solver
              </Button>
            </Link>
            <Link href="/portal/examinations/marks-entry">
              <Button variant="outline" className="w-full justify-start gap-2">
                <FileText className="h-4 w-4" /> Spreadsheet Marks Entry
              </Button>
            </Link>
            <Link href="/portal/examinations/results/calculate">
              <Button variant="outline" className="w-full justify-start gap-2">
                <Award className="h-4 w-4" /> Calculate &amp; Approve Results
              </Button>
            </Link>
            <Link href="/portal/examinations/report-cards">
              <Button variant="outline" className="w-full justify-start gap-2">
                <FileCheck2 className="h-4 w-4" /> Report Cards &amp; 10 Templates
              </Button>
            </Link>
            <Link href="/portal/examinations/promotions">
              <Button variant="outline" className="w-full justify-start gap-2">
                <GraduationCap className="h-4 w-4" /> Supplementary &amp; Promotions
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent Examinations</CardTitle>
          <Link href="/portal/examinations/analytics">
            <Button variant="ghost" size="sm" className="gap-1">
              <BarChart3 className="h-4 w-4" /> Analytics &amp; Registers
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {summary.recentExaminations.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No examinations configured for this session yet. Launch the Examination Wizard to set up subjects, grading scales, and schedules.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2 pr-4">Code &amp; Name</th>
                    <th className="py-2 pr-4">Pattern</th>
                    <th className="py-2 pr-4">Subjects / Candidates</th>
                    <th className="py-2 pr-4">Window</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {summary.recentExaminations.map((ex) => (
                    <tr key={ex.id}>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-foreground">{ex.name}</div>
                        <div className="font-mono text-xs text-muted-foreground">{ex.code}</div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">
                        {ex.pattern.replace(/_/g, " ")}
                      </td>
                      <td className="py-3 pr-4 text-xs tabular-nums">
                        {ex._count?.examSubjects ?? 0} subjects • {ex._count?.candidates ?? 0} candidates
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">
                        {String(ex.startDate).slice(0, 10)} → {String(ex.endDate).slice(0, 10)}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={statusBadgeVariant(ex.status)}>{ex.status.replace(/_/g, " ")}</Badge>
                      </td>
                      <td className="py-3 text-right">
                        <Link href={`/portal/examinations/${ex.id}`}>
                          <Button variant="outline" size="sm">Open Workspace</Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Terms & Exam Types", href: "/portal/examinations/terms", icon: BookOpen },
          { label: "Halls, Seating & Invigilators", href: "/portal/examinations/seating", icon: LayoutGrid },
          { label: "Admit Cards & Attendance", href: "/portal/examinations/admit-cards", icon: ClipboardCheck },
          { label: "Corrections & Rechecking", href: "/portal/examinations/corrections", icon: ShieldAlert },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <Link key={tile.href} href={tile.href}>
              <Card className="border-border p-4 transition-colors hover:bg-muted/40">
                <div className="flex items-center gap-3">
                  <Icon className="h-5 w-5 text-primary" />
                  <span className="text-sm font-medium text-foreground">{tile.label}</span>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <ExamControllerExtras />
    </div>
  );
}
