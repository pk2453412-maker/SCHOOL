import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import {
  getExaminationDetail,
  listAcademicTerms,
  listExaminations,
  listExaminationTypes,
  listGradingScales,
} from "@/server/examinations/exams-setup-schedule.service";
import {
  getExaminationAnalyticsAndExports,
  getExaminationDashboardSummary,
  getMarksEntryWorkspace,
  listExamAttendanceRecords,
  listStudentExaminationResults,
} from "@/server/examinations/marks-results.service";
import {
  getExaminationCreationOptions,
  listMarksSubmissionsAndCorrections,
  listSchedulesRoomsAndInvigilators,
  listSupplementaryAndPromotionsOverview,
} from "@/server/examinations/examinations-queries.service";
import {
  listAuthorizedReportCards,
  listOrSeedReportCardTemplates,
} from "@/server/examinations/report-cards.service";
import { ExaminationDashboard } from "./ExaminationDashboard";
import {
  AdmitCardPreview,
  ExamScheduleBuilder,
  ExamSeatingPlanner,
  ExaminationCalendar,
  ExaminationEligibilityTable,
  ExaminationWizard,
  GradingScaleEditor,
  InvigilatorAssignmentTable,
} from "./ExaminationSetupComponents";
import {
  ExamAttendanceRegister,
  ExaminationAnalyticsPanel,
  MarksEntryGrid,
  MarksImportWizard,
  MarksSubmissionProgress,
  PromotionRecommendationTable,
  ReportCardBuilder,
  ResultApprovalPanel,
  ResultCalculationWizard,
  SubjectResultTable,
} from "./MarksResultsComponents";
import { statusBadgeVariant } from "./formatters";

export type ExaminationsPortalSectionKey =
  | "overview"
  | "types"
  | "terms"
  | "create"
  | "detail"
  | "schedules"
  | "schedule-builder"
  | "eligibility"
  | "halls"
  | "seating"
  | "invigilators"
  | "admit-cards"
  | "attendance"
  | "marks-entry"
  | "marks-import"
  | "marks-review"
  | "grading-scales"
  | "results"
  | "results-calculate"
  | "results-approvals"
  | "results-publication"
  | "report-cards"
  | "report-card-templates"
  | "report-card-builder"
  | "supplementary"
  | "rechecking"
  | "corrections"
  | "promotions"
  | "analytics"
  | "reports"
  | "settings";

const SECTION_META: Record<ExaminationsPortalSectionKey, { title: string; subtitle: string }> = {
  overview: { title: "Examinations & Assessment Command Center", subtitle: "Unified examination schedules, marks governance, deterministic results, and report card engine." },
  types: { title: "Examination Types", subtitle: "Configure assessment formats, weighting policies, and grade-level applicability." },
  terms: { title: "Academic Assessment Terms", subtitle: "Define reporting terms, term dates, and annual aggregation weights." },
  create: { title: "Create Examination Wizard", subtitle: "Configure classes, assessment components, passing thresholds, and grading scales." },
  detail: { title: "Examination Workspace", subtitle: "End-to-end orchestration from schedule validation to report card issuance." },
  schedules: { title: "Examination Schedules & Timetable", subtitle: "Published and draft examination timetables validated against holidays and rooms." },
  "schedule-builder": { title: "Schedule Builder & Auto Solver", subtitle: "Conflict-free schedule optimization with versioned approvals." },
  eligibility: { title: "Candidate Eligibility & Roll Numbers", subtitle: "Enrollment-verified candidate rosters; pending school fees never block access." },
  halls: { title: "Examination Halls & Room Capacities", subtitle: "Configure physical classrooms with examination seating capacities." },
  seating: { title: "Row-Column Seating Planner", subtitle: "Deterministic seating allocations with class interleaving and accessible seats." },
  invigilators: { title: "Invigilator Duty Roster", subtitle: "Assign duties checked against approved employee leave and teaching timetables." },
  "admit-cards": { title: "Admit Card Generator", subtitle: "Issue private A4 admit card PDFs with non-PII QR verification." },
  attendance: { title: "Examination Session Attendance", subtitle: "Distinguish PRESENT, ABSENT, EXEMPTED, and DEFERRED assessment sessions." },
  "marks-entry": { title: "Spreadsheet Marks Entry", subtitle: "Teacher-assigned subject component entry with keyboard navigation and strict bounds." },
  "marks-import": { title: "Bulk CSV Marks Import", subtitle: "Import marks sheets safely preserving leading zeros and locked entries." },
  "marks-review": { title: "Marks Review & Locking Queue", subtitle: "Controller review, change requests, and immutable submission locking." },
  "grading-scales": { title: "Grading Scales & Thresholds", subtitle: "Configure percentage bands, grade points, and passing criteria." },
  results: { title: "Examination Results Ledger", subtitle: "Authoritative student & subject results released only after explicit approval." },
  "results-calculate": { title: "Result Calculation Runs", subtitle: "Deterministic hundredths calculation runs preserving exact input hashes." },
  "results-approvals": { title: "Result Approvals", subtitle: "Executive approval sign-off bound strictly to version hashes." },
  "results-publication": { title: "Result Publication & Scheduling", subtitle: "Immediate or scheduled release with privacy-safe parent/student alerts." },
  "report-cards": { title: "Student Report Cards", subtitle: "Private A4/Landscape PDF report cards from 10 validated layout templates." },
  "report-card-templates": { title: "Report Card Template Library", subtitle: "10 configurable school transcript templates." },
  "report-card-builder": { title: "Report Card Template Builder", subtitle: "Configure branding, subject columns, remarks, and co-curricular sections." },
  supplementary: { title: "Supplementary & Improvement Exams", subtitle: "Link improvement attempts with HIGHEST_VALID or LATEST_ATTEMPT rules." },
  rechecking: { title: "Result Rechecking & Revaluation", subtitle: "Reviewed student and parent rechecking workflow preserving originals." },
  corrections: { title: "Locked Marks Correction Requests", subtitle: "Audited post-lock correction approvals and revision history." },
  promotions: { title: "Student Promotion Recommendations", subtitle: "Result-linked recommendations requiring authorized human confirmation." },
  analytics: { title: "Academic Performance Analytics", subtitle: "Pass rates, subject averages, and completion progress using explicit denominators." },
  reports: { title: "Tabulation Registers & Exports", subtitle: "Audit-logged CSV and printable examination registers." },
  settings: { title: "Examination Policy Settings", subtitle: "Rounding rules, absent-as-zero safeguards, GPA mode, and QR secret policy." },
};

export async function ExaminationsPortalView({
  section,
  examinationId,
}: {
  section: ExaminationsPortalSectionKey;
  examinationId?: string;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") {
    return <AccessDeniedState />;
  }

  const meta = SECTION_META[section];
  const primaryExamList = await listExaminations().catch(() => []);
  const targetExamId = examinationId ?? primaryExamList[0]?.id;

  return (
    <PageContainer className="space-y-6 py-6">
      <PageHeader
        title={meta.title}
        description={meta.subtitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/portal/examinations">
              <Button variant="outline" size="sm">Command Center</Button>
            </Link>
            <Link href="/portal/examinations/create">
              <Button variant="primary" size="sm">New Examination</Button>
            </Link>
          </div>
        }
      />

      {section === "overview" && (
        <OverviewSection />
      )}

      {section === "create" && <CreateSection />}
      {section === "types" && <TypesSection />}
      {section === "terms" && <TermsSection />}
      {section === "grading-scales" && <GradingScalesSection />}
      {section === "detail" && targetExamId && <ExamDetailSection examinationId={targetExamId} />}

      {(section === "schedules" || section === "schedule-builder") && (
        <SchedulesSection examinationId={targetExamId} showBuilder={section === "schedule-builder"} />
      )}
      {section === "eligibility" && <ExaminationEligibilityTable examinationId={targetExamId} />}
      {(section === "halls" || section === "seating") && <SeatingSection examinationId={targetExamId} />}
      {section === "invigilators" && <InvigilatorsSection examinationId={targetExamId} />}
      {section === "admit-cards" && <AdmitCardsSection examinationId={targetExamId} />}
      {section === "attendance" && targetExamId && <AttendanceSection examinationId={targetExamId} />}
      {section === "marks-entry" && targetExamId && <MarksEntrySection examinationId={targetExamId} />}
      {section === "marks-import" && <MarksImportWizard examinationId={targetExamId} />}
      {section === "marks-review" && <MarksReviewSection examinationId={targetExamId} />}
      {(section === "results" || section === "results-calculate" || section === "results-approvals" || section === "results-publication") && (
        <ResultsSection examinationId={targetExamId} showCalculate={section === "results-calculate"} showApprovals={section === "results-approvals" || section === "results-publication"} />
      )}
      {(section === "report-cards" || section === "report-card-templates" || section === "report-card-builder") && (
        <ReportCardsSection examinationId={targetExamId} />
      )}
      {(section === "rechecking" || section === "corrections") && (
        <CorrectionsSection examinationId={targetExamId} />
      )}
      {(section === "supplementary" || section === "promotions") && <PromotionsSection />}
      {(section === "analytics" || section === "reports") && targetExamId && (
        <AnalyticsSection examinationId={targetExamId} />
      )}
      {section === "settings" && (
        <Card className="border-border">
          <CardHeader><CardTitle className="text-base">Configured Examination Policies</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground">
            <p>• Published results &amp; issued report cards are database-trigger immutable; corrections issue superseded versions.</p>
            <p>• Absent students remain marked ABSENT rather than numeric zero unless an explicit policy override is enabled.</p>
            <p>• Student fee dues never automatically bar candidates from examination admission or admit cards.</p>
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
}

async function OverviewSection() {
  const summary = await getExaminationDashboardSummary().catch(() => null);
  if (!summary) {
    return <InlineAlert variant="warning" title="Examinations Access Restricted">Insufficient permissions or examination module entitlement inactive.</InlineAlert>;
  }
  return <ExaminationDashboard summary={summary} />;
}

async function CreateSection() {
  const options = await getExaminationCreationOptions().catch(() => null);
  if (!options) return <AccessDeniedState />;
  return (
    <ExaminationWizard
      options={{
        ...options,
        gradingScales: options.gradingScales.map((s) => ({
          id: s.id,
          code: s.code,
          name: s.name,
          bands: s.bands.map((b) => ({
            gradeLabel: b.gradeLabel,
            minScore: Number(b.minScore),
            maxScore: Number(b.maxScore),
          })),
        })),
      }}
    />
  );
}

async function TypesSection() {
  const types = await listExaminationTypes().catch(() => []);
  return (
    <Card className="border-border">
      <CardHeader><CardTitle className="text-base">Configured Examination Types ({types.length})</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-xs">
        {types.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded border border-border p-3">
            <div>
              <div className="font-semibold">{t.name} <span className="font-mono text-muted-foreground">({t.code})</span></div>
              <div className="text-muted-foreground">Default pattern: {t.defaultPattern} • Weight: {t.defaultWeightBps / 100}%</div>
            </div>
            <Badge variant={t.contributesToAnnual ? "default" : "outline"}>
              {t.contributesToAnnual ? "Annual Contributor" : "Diagnostic / Standalone"}
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

async function TermsSection() {
  const terms = await listAcademicTerms().catch(() => []);
  return (
    <Card className="border-border">
      <CardHeader><CardTitle className="text-base">Academic Terms ({terms.length})</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-xs">
        {terms.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded border border-border p-3">
            <div>
              <div className="font-semibold">{t.name} ({t.code})</div>
              <div className="font-mono text-muted-foreground">{String(t.startDate).slice(0, 10)} → {String(t.endDate).slice(0, 10)}</div>
            </div>
            <Badge variant="outline">Weight {t.resultWeightBps / 100}%</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

async function GradingScalesSection() {
  const scales = await listGradingScales().catch(() => []);
  return (
    <GradingScaleEditor
      scales={scales.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        bands: s.bands.map((b) => ({
          gradeLabel: b.gradeLabel,
          minScore: Number(b.minScore),
          maxScore: Number(b.maxScore),
        })),
      }))}
    />
  );
}

async function ExamDetailSection({ examinationId }: { examinationId: string }) {
  const exam = await getExaminationDetail(examinationId).catch(() => null);
  if (!exam) return <InlineAlert variant="warning" title="Not Found">Examination record not found or unauthorized.</InlineAlert>;
  return (
    <div className="space-y-4">
      <Card className="border-border">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">{exam.name} ({exam.code})</CardTitle>
            <p className="text-xs text-muted-foreground">{exam.branch.name} • {exam.academicSession.name} • {exam.pattern}</p>
          </div>
          <Badge variant={statusBadgeVariant(exam.status)}>{exam.status}</Badge>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4 text-xs">
          <Link href="/portal/examinations/schedules/builder"><Button variant="outline" size="sm" className="w-full">Schedule Builder</Button></Link>
          <Link href="/portal/examinations/marks-entry"><Button variant="outline" size="sm" className="w-full">Marks Entry</Button></Link>
          <Link href="/portal/examinations/results/calculate"><Button variant="outline" size="sm" className="w-full">Calculate Results</Button></Link>
          <Link href="/portal/examinations/report-cards"><Button variant="primary" size="sm" className="w-full">Report Cards</Button></Link>
        </CardContent>
      </Card>
    </div>
  );
}

async function SchedulesSection({ examinationId, showBuilder }: { examinationId?: string; showBuilder: boolean }) {
  const data = await listSchedulesRoomsAndInvigilators(examinationId).catch(() => null);
  if (!data) return <AccessDeniedState />;
  return (
    <div className="space-y-4">
      {showBuilder && <ExamScheduleBuilder examinationId={examinationId} />}
      <ExaminationCalendar schedules={data.schedules} />
    </div>
  );
}

async function SeatingSection({ examinationId }: { examinationId?: string }) {
  const data = await listSchedulesRoomsAndInvigilators(examinationId).catch(() => null);
  if (!data) return <AccessDeniedState />;
  return <ExamSeatingPlanner rooms={data.rooms} seats={data.seats} examinationId={examinationId} />;
}

async function InvigilatorsSection({ examinationId }: { examinationId?: string }) {
  const data = await listSchedulesRoomsAndInvigilators(examinationId).catch(() => null);
  if (!data) return <AccessDeniedState />;
  return <InvigilatorAssignmentTable invigilators={data.invigilators} />;
}

async function AdmitCardsSection({ examinationId }: { examinationId?: string }) {
  const data = await listSchedulesRoomsAndInvigilators(examinationId).catch(() => null);
  if (!data) return <AccessDeniedState />;
  return <AdmitCardPreview admitCards={data.admitCards} examinationId={examinationId} />;
}

async function AttendanceSection({ examinationId }: { examinationId: string }) {
  const records = await listExamAttendanceRecords(examinationId).catch(() => []);
  return <ExamAttendanceRegister examinationId={examinationId} records={records} />;
}

async function MarksEntrySection({ examinationId }: { examinationId: string }) {
  const ws = await getMarksEntryWorkspace(examinationId).catch(() => null);
  if (!ws || !ws.activeComponentId || !ws.subjects[0]) {
    return <InlineAlert variant="info" title="Marks Workspace">No assigned examination subjects or assessment components ready yet.</InlineAlert>;
  }
  const activeComp = ws.subjects.flatMap((s) => s.components).find((c) => c.id === ws.activeComponentId) ?? ws.subjects[0].components[0]!;
  return (
    <MarksEntryGrid
      examinationId={ws.examination.id}
      componentId={activeComp.id}
      academicClassId={ws.subjects[0].academicClassId}
      maxMarks={Number(activeComp.maxMarks)}
      submissionStatus={ws.submissionStatus}
      initialRoster={ws.roster}
    />
  );
}

async function MarksReviewSection({ examinationId }: { examinationId?: string }) {
  const data = await listMarksSubmissionsAndCorrections(examinationId).catch(() => null);
  if (!data) return <AccessDeniedState />;
  return (
    <MarksSubmissionProgress
      examinationId={examinationId}
      submissions={data.submissions.map((s) => ({
        ...s,
        component: { ...s.component, maxMarks: Number(s.component.maxMarks) },
      }))}
    />
  );
}

async function ResultsSection({
  examinationId,
  showCalculate,
  showApprovals,
}: {
  examinationId?: string;
  showCalculate: boolean;
  showApprovals: boolean;
}) {
  const [results, meta] = await Promise.all([
    listStudentExaminationResults({ examinationId }).catch(() => []),
    listMarksSubmissionsAndCorrections(examinationId).catch(() => null),
  ]);
  return (
    <div className="space-y-6">
      {showCalculate && <ResultCalculationWizard examinationId={examinationId} />}
      {showApprovals && meta && <ResultApprovalPanel versions={meta.resultVersions} />}
      <SubjectResultTable
        results={results.map((r) => ({
          id: r.id,
          obtainedMarksTotal: Number(r.obtainedMarksTotal),
          maxMarksTotal: Number(r.maxMarksTotal),
          percentage: Number(r.percentage),
          overallGrade: r.overallGrade,
          gpa: r.gpa ? Number(r.gpa) : null,
          rankInClass: r.rankInClass,
          status: r.status,
          isPublished: r.isPublished,
          student: r.student,
          examination: r.examination,
        }))}
      />
    </div>
  );
}

async function ReportCardsSection({ examinationId }: { examinationId?: string }) {
  const [cards] = await Promise.all([
    listAuthorizedReportCards({ examinationId }).catch(() => []),
    listOrSeedReportCardTemplates().catch(() => []),
  ]);
  return <ReportCardBuilder examinationId={examinationId} reportCards={cards} />;
}

async function CorrectionsSection({ examinationId }: { examinationId?: string }) {
  const data = await listMarksSubmissionsAndCorrections(examinationId).catch(() => null);
  if (!data) return <AccessDeniedState />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Locked Marks Correction Requests ({data.corrections.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          {data.corrections.map((c) => (
            <div key={c.id} className="rounded border border-border p-3">
              <div className="flex items-center justify-between font-semibold">
                <span>{c.marksEntry.student.preferredDisplayName} • {c.marksEntry.component.name}</span>
                <Badge variant={statusBadgeVariant(c.status)}>{c.status}</Badge>
              </div>
              <div className="mt-1 font-mono text-muted-foreground">
                Original: {c.originalMarks !== null ? Number(c.originalMarks) : "—"} → Proposed: {c.proposedMarks !== null ? Number(c.proposedMarks) : "—"}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Rechecking &amp; Revaluation ({data.recheckings.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          {data.recheckings.map((r) => (
            <div key={r.id} className="rounded border border-border p-3">
              <div className="flex items-center justify-between font-semibold">
                <span>{r.student.preferredDisplayName} • {r.subject.name}</span>
                <Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge>
              </div>
              <div className="mt-1 text-muted-foreground">{r.reason}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

async function PromotionsSection() {
  const data = await listSupplementaryAndPromotionsOverview().catch(() => null);
  if (!data) return <AccessDeniedState />;
  return <PromotionRecommendationTable promotions={data.promotions} />;
}

async function AnalyticsSection({ examinationId }: { examinationId: string }) {
  const res = await getExaminationAnalyticsAndExports(examinationId, false).catch(() => null);
  if (!res) return <InlineAlert variant="info" title="Analytics">No computed student result data for this examination yet.</InlineAlert>;
  return <ExaminationAnalyticsPanel analytics={res.analytics} examinationId={examinationId} />;
}
