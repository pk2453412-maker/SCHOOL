import { marketingRoutes, type MarketingFeatureStatus } from "../config/marketing-config";

export interface CampusBuilding {
  id:
    | "administration"
    | "academics"
    | "finance"
    | "learning"
    | "website"
    | "applications"
    | "infrastructure";
  code: string;
  name: string;
  wingLabel: string;
  pillar: "Manage" | "Educate" | "Connect" | "Understand";
  status: MarketingFeatureStatus;
  headline: string;
  description: string;
  useCaseTitle: string;
  schoolUseCase: string;
  ctaLabel: string;
  ctaHref: string;
  /** Center coordinates inside the 800x560 isometric SVG canvas for connection lines & keyboard focus indicators */
  coords: { x: number; y: number };
  accentHex: string;
}

export const campusBuildings: readonly CampusBuilding[] = [
  {
    id: "administration",
    code: "01",
    name: "Administration Wing",
    wingLabel: "School ERP & Branches",
    pillar: "Manage",
    status: "AVAILABLE",
    headline: "Admissions, student records, and multi-branch control from one ledger.",
    description:
      "Unifies applicant intake, enrollment transitions, employee onboarding, custom school roles, and session locks inside a strict school boundary.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "An admissions coordinator converts an approved inquiry into an active enrollment, links verified guardians, and assigns a roll section without re-entering records across spreadsheets.",
    ctaLabel: "Explore ERP workspace",
    ctaHref: marketingRoutes.sections.productExperience,
    coords: { x: 185, y: 175 },
    accentHex: "#3156D8",
  },
  {
    id: "academics",
    code: "02",
    name: "Academic Hall",
    wingLabel: "Classes, Timetables & Exams",
    pillar: "Educate",
    status: "AVAILABLE",
    headline: "Conflict-checked timetables, attendance registers, and result approvals.",
    description:
      "Connects class structures, teacher subject assignments, substitution schedules, daily attendance, and moderated examination results.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "When a mathematics teacher takes approved leave, the coordinator assigns a free period substitute on the active timetable while mark entry remains restricted to authorized class teachers.",
    ctaLabel: "View academic workflow",
    ctaHref: marketingRoutes.sections.schoolDay,
    coords: { x: 400, y: 112 },
    accentHex: "#3156D8",
  },
  {
    id: "finance",
    code: "03",
    name: "Finance Office",
    wingLabel: "Fees, Accounting & Payroll",
    pillar: "Manage",
    status: "AVAILABLE",
    headline: "Precision fee ledgers, receipts, and salary slips balanced in integer minor units.",
    description:
      "Manages structured fee schedules, concessions, double-entry journal postings, verified receipts, and attendance-aware payroll cycles.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "A verified fee settlement automatically posts the student ledger credit and balanced accounting journal together, generating an authorized PDF receipt for parents.",
    ctaLabel: "Inspect fee workspace",
    ctaHref: marketingRoutes.sections.productExperience,
    coords: { x: 615, y: 178 },
    accentHex: "#FFCB70",
  },
  {
    id: "learning",
    code: "04",
    name: "Learning Pavilion",
    wingLabel: "Homework, LMS & Library",
    pillar: "Educate",
    status: "AVAILABLE",
    headline: "Digital classrooms, curated lessons, quizzes, and library lending connected.",
    description:
      "Delivers teacher-paced digital units, homework attachments, rubric grading, timed online quizzes, and physical library catalog tracking.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "Students read lesson notes, submit worksheet photos cleanly before the server deadline, and check out physical library titles without leaving their class context.",
    ctaLabel: "Follow the school day",
    ctaHref: marketingRoutes.sections.schoolDay,
    coords: { x: 165, y: 345 },
    accentHex: "#BCE6CB",
  },
  {
    id: "website",
    code: "05",
    name: "Digital Publishing Studio",
    wingLabel: "Website Builder & Custom Domains",
    pillar: "Connect",
    status: "AVAILABLE",
    headline: "Your school’s public website designed, approved, and published on its own domain.",
    description:
      "Offers twenty structured school website templates, modular section editing, version rollback, sitemap generation, and hostname verification.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "A school communications coordinator updates admissions calendar highlights in draft mode, routes for principal approval, and publishes straight to the school’s verified custom domain.",
    ctaLabel: "Open Website Studio",
    ctaHref: marketingRoutes.sections.websiteStudio,
    coords: { x: 632, y: 350 },
    accentHex: "#3156D8",
  },
  {
    id: "applications",
    code: "06",
    name: "Connected App Tower",
    wingLabel: "School-Branded Mobile Suite",
    pillar: "Connect",
    status: "PREVIEW",
    headline: "Independent Android APK & iPhone PWA identities powered by one core.",
    description:
      "Generates school-specific Android configuration, Safari Home Screen PWA manifests, and printable installation posters served from the school’s own site.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "Parents visit their school website’s download page and choose either direct Android APK installation guidance or one-tap Safari Home Screen setup under their school’s own emblem.",
    ctaLabel: "Preview school apps",
    ctaHref: marketingRoutes.sections.mobileApps,
    coords: { x: 486, y: 425 },
    accentHex: "#BCE6CB",
  },
  {
    id: "infrastructure",
    code: "07",
    name: "Central Dispatch & Core",
    wingLabel: "Automation, Analytics & Security",
    pillar: "Understand",
    status: "AVAILABLE",
    headline: "Tenant-isolated PostgreSQL core orchestrating every workflow cleanly.",
    description:
      "Executes validated automation chains, analytics summaries, and Row-Level Security enforcement behind one centralized backend.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "Every morning register update, fee confirmation, and notification job runs inside explicit school-scoped transactions so School A records never cross into School B.",
    ctaLabel: "Inspect platform architecture",
    ctaHref: marketingRoutes.sections.infrastructure,
    coords: { x: 400, y: 274 },
    accentHex: "#161B22",
  },
];
