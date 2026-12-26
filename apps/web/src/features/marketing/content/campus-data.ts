import { type MarketingFeatureStatus } from "../config/marketing-config";

export interface CampusBuilding {
  id:
    | "administration"
    | "academics"
    | "finance"
    | "learning"
    | "transport"
    | "hostel"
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
  /** Center coordinates inside the 800x560 isometric SVG canvas */
  coords: { x: number; y: number };
  accentHex: string;
}

export const campusBuildings: readonly CampusBuilding[] = [
  {
    id: "administration",
    code: "01",
    name: "Reception & Admin Office",
    wingLabel: "Admissions & Student Records",
    pillar: "Manage",
    status: "AVAILABLE",
    headline: "Admissions enquiries, reception logs, and student dossiers in one place.",
    description:
      "Unifies front-office applicant intake, document review, ID cards, verified guardian links, and active student promotions.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "A receptionist records an admission enquiry, which moves seamlessly through document verification onto the class roll without retyping student or guardian records.",
    ctaLabel: "Explore Admissions",
    ctaHref: "/products/admissions",
    coords: { x: 185, y: 175 },
    accentHex: "#1746D1",
  },
  {
    id: "academics",
    code: "02",
    name: "Academic Wing & Classrooms",
    wingLabel: "Timetables, Attendance & Exams",
    pillar: "Educate",
    status: "AVAILABLE",
    headline: "Timetables, classroom registers, homework, and examination report cards.",
    description:
      "Connects teacher subject schedules, morning homeroom attendance, homework submissions, and moderated term marks.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "Teachers record attendance at assembly close, assign worksheet uploads inside their classroom view, and submit moderated marks behind principal approval.",
    ctaLabel: "Explore Timetable & Attendance",
    ctaHref: "/products/timetable",
    coords: { x: 400, y: 112 },
    accentHex: "#1746D1",
  },
  {
    id: "finance",
    code: "03",
    name: "Finance & Accounts Desk",
    wingLabel: "Fees, Receipts & Payroll",
    pillar: "Manage",
    status: "AVAILABLE",
    headline: "Precision fee ledgers, receipts, expenses, and private staff payroll.",
    description:
      "Manages class-wise fee plans, sibling concessions, sequential receipts, expense vouchers, and attendance-linked staff payslips.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "A settled payment updates the family balance immediately, issues a verified PDF receipt, and balances cleanly inside the school accounts register.",
    ctaLabel: "Explore Fees & Finance",
    ctaHref: "/products/fees-finance",
    coords: { x: 615, y: 178 },
    accentHex: "#1746D1",
  },
  {
    id: "learning",
    code: "04",
    name: "Library & Computer Lab",
    wingLabel: "Books, Circulation & Resources",
    pillar: "Educate",
    status: "AVAILABLE",
    headline: "ISBN book cataloguing, barcode checkouts, and practical lab lessons connected.",
    description:
      "Supports library member limits, barcode lending and returns, overdue follow-ups, study worksheets, and lab store equipment.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "Librarians scan student barcodes to issue reading books while science and computer faculty share structured reference notes with assigned classes.",
    ctaLabel: "Explore Library Management",
    ctaHref: "/products/library",
    coords: { x: 165, y: 345 },
    accentHex: "#1746D1",
  },
  {
    id: "transport",
    code: "05",
    name: "School Gate & Transport Bay",
    wingLabel: "Buses, Routes & Gate Passes",
    pillar: "Connect",
    status: "AVAILABLE",
    headline: "Vehicles, bus stops, driver schedules, and student route allocation.",
    description:
      "Maintains school vehicle compliance records, pickup and drop stops, route capacities, driver trip checklists, and guardian gate clearance.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "Bus drivers view their designated morning route stops while office coordinators assign pickup slabs linked straight into student fee accounts.",
    ctaLabel: "Explore Transport Management",
    ctaHref: "/products/transport",
    coords: { x: 632, y: 350 },
    accentHex: "#1746D1",
  },
  {
    id: "hostel",
    code: "06",
    name: "Hostel & Sports Grounds",
    wingLabel: "Residential Blocks & Campus Store",
    pillar: "Connect",
    status: "AVAILABLE",
    headline: "Hostel room capacities, warden roll call, visitor passes, and stock stores.",
    description:
      "Organizes residential hostel wings, room and bed assignments, warden night roll calls, authorized gate passes, sports equipment, and uniform stores.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "Hostel wardens reconcile evening dormitory roll call alongside parent-approved weekend gate passes while the store team tracks issued sports gear.",
    ctaLabel: "Explore Hostel Management",
    ctaHref: "/products/hostel",
    coords: { x: 486, y: 425 },
    accentHex: "#1746D1",
  },
  {
    id: "infrastructure",
    code: "07",
    name: "Principal Office & Digital Hub",
    wingLabel: "Websites, Mobile & Multi-Branch",
    pillar: "Understand",
    status: "AVAILABLE",
    headline: "School leadership overview, custom-domain websites, mobile access, and branches.",
    description:
      "Connects principal approvals, consolidated multi-branch reporting, school-branded websites, and mobile web/Android delivery on a strict tenant core.",
    useCaseTitle: "In daily school operation",
    schoolUseCase:
      "The Principal reviews daily attendance completion across classes, approves a school notice update for the public website, and oversees multi-campus progress.",
    ctaLabel: "Explore Principal Solutions",
    ctaHref: "/solutions/principals",
    coords: { x: 400, y: 274 },
    accentHex: "#081B38",
  },
];
