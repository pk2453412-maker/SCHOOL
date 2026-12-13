export type ExaminationPattern =
  | "MARKS_BASED"
  | "GRADE_BASED"
  | "COMPETENCY_BASED"
  | "DESCRIPTIVE"
  | "WEIGHTED_TERM"
  | "THEORY_PRACTICAL";

export type ExaminationLifecycleStatus =
  | "DRAFT"
  | "CONFIGURED"
  | "SCHEDULED"
  | "SCHEDULE_PUBLISHED"
  | "IN_PROGRESS"
  | "MARKS_ENTRY"
  | "MARKS_REVIEW"
  | "RESULT_CALCULATED"
  | "RESULT_APPROVED"
  | "RESULT_PUBLISHED"
  | "COMPLETED"
  | "CANCELLED"
  | "ARCHIVED";

export type AssessmentComponentKind =
  | "WRITTEN"
  | "ORAL"
  | "PRACTICAL"
  | "PROJECT"
  | "ASSIGNMENT"
  | "VIVA"
  | "CLASSWORK"
  | "INTERNAL_ASSESSMENT"
  | "COMPETENCY"
  | "CO_CURRICULAR";

export type SchedulePublicationStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "APPROVED"
  | "PUBLISHED"
  | "SUPERSEDED";

export type ExamAttendanceStatus =
  | "NOT_MARKED"
  | "PRESENT"
  | "ABSENT"
  | "EXEMPTED"
  | "DEFERRED";

export type MarksSubmissionStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "LOCKED"
  | "REOPENED";

export type ResultCalculationRunStatus =
  | "QUEUED"
  | "VALIDATING"
  | "CALCULATING"
  | "REVIEW_REQUIRED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type StudentResultStatus =
  | "PASS"
  | "FAIL"
  | "COMPARTMENT"
  | "INCOMPLETE"
  | "ABSENT"
  | "WITHHELD"
  | "EXEMPTED"
  | "NOT_APPLICABLE";

export type RecheckingStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "REVIEW_COMPLETED"
  | "NO_CHANGE"
  | "CORRECTION_APPROVED"
  | "CLOSED";

export type MarksCorrectionStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "APPLIED";

export type PromotionRecommendationStatus =
  | "RECOMMENDED_FOR_PROMOTION"
  | "REVIEW_REQUIRED"
  | "SUPPLEMENTARY_REQUIRED"
  | "PROMOTION_APPROVED"
  | "RETAINED"
  | "GRADUATION_APPROVED";

export type ExamAttemptKind = "REGULAR" | "SUPPLEMENTARY" | "IMPROVEMENT";

export type SupplementarySelectionPolicy = "HIGHEST_VALID" | "LATEST_ATTEMPT" | "REPLACE_SUBJECT";

export type RoundingMode = "HALF_UP" | "FLOOR" | "CEIL";

export interface GradeBandDefinition {
  gradeLabel: string;
  minScore: number;
  maxScore: number;
  maxExclusive: boolean;
  gradePoint: number | null;
  description?: string | null;
  isPassing: boolean;
  displayOrder: number;
}

export interface ComponentScoreInput {
  componentId: string;
  componentCode: string;
  componentName: string;
  kind: AssessmentComponentKind;
  maxMarks: number;
  passingMarks: number | null;
  weightBps: number;
  obtainedMarks: number | null;
  graceMarks: number;
  attendanceStatus: ExamAttendanceStatus;
}

export interface SubjectCalculationInput {
  examinationSubjectId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  isCompulsory: boolean;
  requiresComponentPass: boolean;
  maxMarks: number;
  passingMarks: number;
  weightBps: number;
  credits?: number;
  gradingBands?: readonly GradeBandDefinition[];
  components: readonly ComponentScoreInput[];
}

export interface ReportCardTemplatePreset {
  templateKey:
    | "MODERN_ACADEMIC"
    | "CLASSIC_SCHOOL"
    | "MINIMAL_PROFESSIONAL"
    | "PRIMARY_SCHOOL"
    | "KINDERGARTEN_PROGRESS"
    | "SECONDARY_SCHOOL"
    | "SENIOR_SECONDARY"
    | "COMPETENCY_BASED"
    | "TERM_WISE_PROGRESS"
    | "ANNUAL_CONSOLIDATED";
  name: string;
  description: string;
  pageSize: "A4";
  orientation: "PORTRAIT" | "LANDSCAPE";
  themeColorHex: string;
  layoutConfig: {
    showStudentPhoto: boolean;
    showAttendanceSummary: boolean;
    showTheoryPracticalSplit: boolean;
    showGradePoints: boolean;
    showCoCurricular: boolean;
    showRank: boolean;
    showRemarks: boolean;
    headerStyle: "BANNER" | "BORDERED" | "CLEAN";
    columns: readonly string[];
  };
}
