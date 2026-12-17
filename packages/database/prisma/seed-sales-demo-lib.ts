import { createHash, randomBytes } from "node:crypto";
import type {
  PrismaClient,
  SalesDemoStatus,
  SalesInquiryType,
  SalesLeadStatus,
  SalesOnboardingStage,
  SalesProspectStage,
} from "../generated/client/client";

export interface SeedAccountSpec {
  key: "A" | "B";
  userId: string;
  membershipId: string;
  roleAssignmentId: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  envPasswordKey: "SALES_EXEC_A_PASSWORD" | "SALES_EXEC_B_PASSWORD";
  envEmailKey: "SALES_EXEC_A_EMAIL" | "SALES_EXEC_B_EMAIL";
}

export const SALES_DEMO_ACCOUNTS: readonly SeedAccountSpec[] = [
  {
    key: "A",
    userId: "11111111-1111-4111-8111-111111111001",
    membershipId: "22222222-2222-4222-8222-222222221001",
    roleAssignmentId: "33333333-3333-4333-8333-333333331001",
    email: "sales-exec-a@arclivo.local",
    firstName: "Aarav",
    lastName: "Mehta",
    displayName: "Aarav Mehta (Executive A)",
    envEmailKey: "SALES_EXEC_A_EMAIL",
    envPasswordKey: "SALES_EXEC_A_PASSWORD",
  },
  {
    key: "B",
    userId: "11111111-1111-4111-8111-111111111002",
    membershipId: "22222222-2222-4222-8222-222222221002",
    roleAssignmentId: "33333333-3333-4333-8333-333333331002",
    email: "sales-exec-b@arclivo.local",
    firstName: "Priya",
    lastName: "Nair",
    displayName: "Priya Nair (Executive B)",
    envEmailKey: "SALES_EXEC_B_EMAIL",
    envPasswordKey: "SALES_EXEC_B_PASSWORD",
  },
] as const;

const ALLOWED_LOCAL_DB_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function assertSafeSalesDemoSeedEnvironment(input: {
  nodeEnv: string | undefined;
  allowDevelopmentSeed: string | undefined;
  databaseUrl: string | undefined;
  authResolverUrl?: string | undefined;
  platformAdminUrl?: string | undefined;
}): void {
  if (input.nodeEnv !== "development") {
    throw new Error(
      `Sales demo seed is strictly prohibited when NODE_ENV="${input.nodeEnv ?? "unset"}". Set NODE_ENV=development for isolated local seeding.`,
    );
  }
  if (input.allowDevelopmentSeed !== "true") {
    throw new Error(
      "Sales demo seed rejected: ALLOW_DEVELOPMENT_SEED=true is required for explicit opt-in.",
    );
  }

  const urlsToCheck = [
    ["DATABASE_URL", input.databaseUrl],
    ...(input.authResolverUrl ? [["AUTH_RESOLVER_DATABASE_URL", input.authResolverUrl]] : []),
    ...(input.platformAdminUrl ? [["PLATFORM_ADMIN_DATABASE_URL", input.platformAdminUrl]] : []),
  ] as const;

  for (const [label, rawUrl] of urlsToCheck) {
    if (!rawUrl) {
      throw new Error(`Missing required ${label} connection string.`);
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new Error(`Invalid ${label} URL syntax.`);
    }
    const hostname = parsed.hostname.toLowerCase();
    if (!ALLOWED_LOCAL_DB_HOSTS.has(hostname)) {
      throw new Error(
        `Sales demo seed rejected: ${label} host "${hostname}" is not a verified loopback/local target.`,
      );
    }
    const dbName = parsed.pathname.toLowerCase();
    if (dbName.includes("prod") || dbName.includes("live")) {
      throw new Error(
        `Sales demo seed rejected: ${label} database "${dbName}" appears to target a non-development environment.`,
      );
    }
  }
}

export function deterministicDemoUuid(seedKey: string): string {
  const hex = createHash("sha256").update(`arclivo-sales-demo:${seedKey}`).digest("hex");
  const part1 = hex.slice(0, 8);
  const part2 = hex.slice(8, 12);
  const part3 = `4${hex.slice(13, 16)}`;
  const variantNibble = (8 + (parseInt(hex.slice(16, 17), 16) % 4)).toString(16);
  const part4 = `${variantNibble}${hex.slice(17, 20)}`;
  const part5 = hex.slice(20, 32);
  return `${part1}-${part2}-${part3}-${part4}-${part5}`;
}

export function generateDemoPassword(): string {
  const raw = randomBytes(12).toString("base64url").replace(/[^A-Za-z0-9]/g, "x");
  return `ArcDemo!${raw.slice(0, 12)}9A`;
}

export interface FictionalLeadSpec {
  id: string;
  referenceCode: string;
  execKey: "A" | "B";
  schoolName: string;
  contactName: string;
  email: string;
  phone: string;
  contactRole: string;
  city: string;
  stateProvince: string;
  schoolType: string;
  estimatedStudentCount: number;
  estimatedBranches: number;
  inquiryType: SalesInquiryType;
  status: SalesLeadStatus;
  leadSource: string;
  sourcePage: string;
  preferredContactMethod: string;
  productInterests: string[];
  selectedPlanCode: string;
  selectedTemplateSlug: string;
  existingSoftware: string;
  notes: string;
  createdDaysAgo: number;
  contactedAfterHours: number | null;
  prospectStage: SalesProspectStage | null;
  qualifiedAfterDays: number | null;
  demoSpec: {
    status: SalesDemoStatus;
    demoType: string;
    requestedOffsetDays: number;
    confirmedOffsetHours?: number;
    rescheduledFromOffsetDays?: number;
    preferredTimeSlot: string;
    timezone: string;
    cancellationReason?: string;
    outcomeSummary?: string;
    notes: string;
  } | null;
  followUpSpecs: Array<{
    suffix: string;
    title: string;
    followUpType: string;
    priority: string;
    status: "PENDING" | "COMPLETED" | "CANCELLED";
    dueOffsetHours: number;
    notes: string;
    outcomeNotes?: string;
  }>;
  onboardingSpec: {
    stage: SalesOnboardingStage;
    responsibleDepartment: string;
    checklist: Record<string, boolean>;
    pendingRequirements: string;
    notes: string;
  } | null;
}

const DEMO_SCHOOLS: Array<{
  name: string;
  slug: string;
  contact: string;
  role: string;
  city: string;
  state: string;
  type: string;
  students: number;
  branches: number;
}> = [
  { name: "Arclivo Demo Academy", slug: "arclivo-demo-academy", contact: "Rohan Sharma", role: "Principal", city: "Jaipur", state: "Rajasthan", type: "K-12 CBSE", students: 1450, branches: 2 },
  { name: "Sunrise Demo Public School", slug: "sunrise-demo-public", contact: "Ananya Iyer", role: "Director", city: "Bengaluru", state: "Karnataka", type: "K-12 CBSE", students: 1820, branches: 3 },
  { name: "Bluebell Demo Learning Campus", slug: "bluebell-demo-campus", contact: "Vikram Desai", role: "Trustee", city: "Pune", state: "Maharashtra", type: "ICSE K-12", students: 980, branches: 1 },
  { name: "Greenfield Fictional Academy", slug: "greenfield-fictional", contact: "Meera Krishnan", role: "Vice Principal", city: "Kochi", state: "Kerala", type: "State & CBSE", students: 1120, branches: 1 },
  { name: "Horizon Test School", slug: "horizon-test-school", contact: "Kabir Verma", role: "Chairman", city: "Lucknow", state: "Uttar Pradesh", type: "K-12 CBSE", students: 2100, branches: 4 },
  { name: "Cedar Demo International School", slug: "cedar-demo-intl", contact: "Neha Kapoor", role: "Operations Head", city: "Chandigarh", state: "Chandigarh", type: "IB / Cambridge", students: 760, branches: 1 },
  { name: "Silverline Demo Convent", slug: "silverline-demo-convent", contact: "Arjun Joshi", role: "Administrator", city: "Indore", state: "Madhya Pradesh", type: "K-12 CBSE", students: 1290, branches: 2 },
  { name: "Crescent Fictional High School", slug: "crescent-fictional-high", contact: "Farhan Siddiqui", role: "Principal", city: "Hyderabad", state: "Telangana", type: "ICSE / ISC", students: 1640, branches: 2 },
  { name: "Beacon Demo Vidyalaya", slug: "beacon-demo-vidyalaya", contact: "Pooja Kulkarni", role: "Academic Director", city: "Nagpur", state: "Maharashtra", type: "K-12 CBSE", students: 890, branches: 1 },
  { name: "Oakridge Test Public School", slug: "oakridge-test-public", contact: "Suresh Babu", role: "Managing Trustee", city: "Chennai", state: "Tamil Nadu", type: "Matriculation", students: 1510, branches: 2 },
  { name: "Lotus Sandbox Grammar School", slug: "lotus-sandbox-grammar", contact: "Divya Malhotra", role: "Principal", city: "Gurugram", state: "Haryana", type: "K-12 CBSE", students: 1940, branches: 3 },
  { name: "Maple Demo Heritage School", slug: "maple-demo-heritage", contact: "Siddharth Rao", role: "IT Coordinator", city: "Mysuru", state: "Karnataka", type: "K-12 CBSE", students: 670, branches: 1 },
  { name: "Riverview Fictional Model School", slug: "riverview-fictional-model", contact: "Ritika Sen", role: "Coordinator", city: "Kolkata", state: "West Bengal", type: "ICSE K-12", students: 1180, branches: 1 },
  { name: "Vanguard Demo Collegiate", slug: "vanguard-demo-collegiate", contact: "Manish Tiwari", role: "Director", city: "Bhopal", state: "Madhya Pradesh", type: "Senior Secondary", students: 1360, branches: 2 },
  { name: "Summit Test Preparatory Academy", slug: "summit-test-prep", contact: "Kavita Agarwal", role: "Principal", city: "Noida", state: "Uttar Pradesh", type: "K-12 CBSE", students: 1750, branches: 2 },
  { name: "Emerald Demo Global School", slug: "emerald-demo-global", contact: "Nikhil Bansal", role: "Founder", city: "Surat", state: "Gujarat", type: "International", students: 920, branches: 1 },
  { name: "Harmony Fictional Valley School", slug: "harmony-fictional-valley", contact: "Sneha Patel", role: "Administrator", city: "Ahmedabad", state: "Gujarat", type: "K-12 CBSE", students: 1410, branches: 2 },
  { name: "Pinnacle Demo Scholars", slug: "pinnacle-demo-scholars", contact: "Rajeshwari Menon", role: "Principal", city: "Coimbatore", state: "Tamil Nadu", type: "CBSE K-12", students: 1080, branches: 1 },
  { name: "Aurora Test Public Campus", slug: "aurora-test-campus", contact: "Deepak Chauhan", role: "Operations Manager", city: "Dehradun", state: "Uttarakhand", type: "Boarding K-12", students: 840, branches: 1 },
  { name: "Sterling Demo Senior Secondary", slug: "sterling-demo-srsec", contact: "Garima Bhatia", role: "Trustee", city: "Ludhiana", state: "Punjab", type: "Senior Secondary", students: 1590, branches: 2 },
  { name: "radiant-fictional".replace("radiant-fictional", "Radiant Fictional Public School"), slug: "radiant-fictional-public", contact: "Prashant Mishra", role: "Principal", city: "Patna", state: "Bihar", type: "K-12 CBSE", students: 1230, branches: 1 },
  { name: "Alpine Demo Day School", slug: "alpine-demo-day", contact: "Tanvi Deshmukh", role: "Director", city: "Nashik", state: "Maharashtra", type: "State Board", students: 950, branches: 1 },
  { name: "Solstice Test Knowledge Hub", slug: "solstice-test-hub", contact: "Harish Nambiar", role: "Academic Head", city: "Thiruvananthapuram", state: "Kerala", type: "ICSE K-12", students: 1150, branches: 1 },
  { name: "Cascade Demo Junior College", slug: "cascade-demo-jr", contact: "Swati Reddy", role: "Principal", city: "Visakhapatnam", state: "Andhra Pradesh", type: "K-12 + Jr College", students: 1890, branches: 3 },
  { name: "Banyan Fictional Learning Center", slug: "banyan-fictional-center", contact: "Vivek Saxena", role: "Trustee", city: "Kanpur", state: "Uttar Pradesh", type: "K-12 CBSE", students: 710, branches: 1 },
  { name: "Northstar Demo Vidyapeeth", slug: "northstar-demo-vidyapeeth", contact: "Shruti Chawla", role: "Vice Principal", city: "Amritsar", state: "Punjab", type: "K-12 CBSE", students: 1020, branches: 1 },
  { name: "Meadows Test International", slug: "meadows-test-intl", contact: "Karan Gill", role: "Operations Head", city: "Mohali", state: "Punjab", type: "IB / CBSE", students: 1340, branches: 2 },
  { name: "Saffron Demo Modern School", slug: "saffron-demo-modern", contact: "Pallavi Kulkarni", role: "Principal", city: "Vadodara", state: "Gujarat", type: "K-12 CBSE", students: 1480, branches: 2 },
  { name: "Orchid Fictional Foundation", slug: "orchid-fictional-foundation", contact: "Gautam Sinha", role: "Director", city: "Ranchi", state: "Jharkhand", type: "K-12 CBSE", students: 1160, branches: 1 },
  { name: "Falcon Demo Public Academy", slug: "falcon-demo-public", contact: "Ritu Khanna", role: "Coordinator", city: "Jalandhar", state: "Punjab", type: "K-12 CBSE", students: 910, branches: 1 },
  { name: "Veritas Test Collegiate", slug: "veritas-test-collegiate", contact: "Ashwin Gokhale", role: "Trustee", city: "Thane", state: "Maharashtra", type: "ICSE K-12", students: 2050, branches: 3 },
  { name: "Zenith Demo Progressive School", slug: "zenith-demo-progressive", contact: "Shalini Gupta", role: "Principal", city: "Ghaziabad", state: "Uttar Pradesh", type: "K-12 CBSE", students: 1620, branches: 2 },
  { name: "Amber Fictional Montessori", slug: "amber-fictional-montessori", contact: "Nandini Bose", role: "Founder", city: "Bhubaneswar", state: "Odisha", type: "Primary + CBSE", students: 580, branches: 1 },
  { name: "Crown Demo Model Academy", slug: "crown-demo-model", contact: "Raghavendra Rao", role: "Principal", city: "Hubballi", state: "Karnataka", type: "State / CBSE", students: 1190, branches: 1 },
  { name: "Iris Sandbox Public School", slug: "iris-sandbox-public", contact: "Aditi Bhardwaj", role: "Administrator", city: "Udaipur", state: "Rajasthan", type: "K-12 CBSE", students: 870, branches: 1 },
  { name: "Trident Fictional Education Society", slug: "trident-fictional-society", contact: "Mohan Lal", role: "Secretary", city: "Jodhpur", state: "Rajasthan", type: "School Group", students: 3200, branches: 5 },
  { name: "Lumen Demo Grammar Campus", slug: "lumen-demo-grammar", contact: "Ayesha Khan", role: "Principal", city: "Raipur", state: "Chhattisgarh", type: "K-12 CBSE", students: 1050, branches: 1 },
  { name: "Silverbrook Test Convent", slug: "silverbrook-test-convent", contact: "Preeti Choudhary", role: "Vice Principal", city: "Guwahati", state: "Assam", type: "ICSE K-12", students: 1320, branches: 2 },
  { name: "Aspire Fictional High", slug: "aspire-fictional-high", contact: "Sandeep Hegde", role: "Director", city: "Mangaluru", state: "Karnataka", type: "CBSE K-12", students: 1210, branches: 1 },
  { name: "Noble Demo Charter School", slug: "noble-demo-charter", contact: "Tarun Malhotra", role: "IT Lead", city: "Faridabad", state: "Haryana", type: "K-12 CBSE", students: 1690, branches: 2 },
  { name: "Clearwater Test Scholars", slug: "clearwater-test-scholars", contact: "Bhavna Shah", role: "Principal", city: "Rajkot", state: "Gujarat", type: "State Board", students: 940, branches: 1 },
  { name: "Evergreen Demo Global Campus", slug: "evergreen-demo-global", contact: "Sanjay Bedi", role: "Chairman", city: "Panchkula", state: "Haryana", type: "International", students: 1560, branches: 2 },
  { name: "Crestline Fictional Public", slug: "crestline-fictional-public", contact: "Lakshmi Narayanan", role: "Principal", city: "Madurai", state: "Tamil Nadu", type: "CBSE K-12", students: 1390, branches: 2 },
  { name: "Prism Sandbox Vidyalaya", slug: "prism-sandbox-vidyalaya", contact: "Kunal Sethi", role: "Director", city: "Agra", state: "Uttar Pradesh", type: "K-12 CBSE", students: 1140, branches: 1 },
  { name: "Halcyon Demo Collegiate", slug: "halcyon-demo-collegiate", contact: "Seema Roy", role: "Trustee", city: "Siliguri", state: "West Bengal", type: "ICSE K-12", students: 1270, branches: 1 },
  { name: "Oakwood Fictional Heritage", slug: "oakwood-fictional-heritage", contact: "Parthiban V", role: "Principal", city: "Salem", state: "Tamil Nadu", type: "Matriculation", students: 1490, branches: 2 },
  { name: "Skyline Demo Knowledge Academy", slug: "skyline-demo-knowledge", contact: "Ankita Paul", role: "Administrator", city: "Durgapur", state: "West Bengal", type: "K-12 CBSE", students: 990, branches: 1 },
  { name: "Vista Test Educational Campus", slug: "vista-test-campus", contact: "Pranav Deshpande", role: "Director", city: "Aurangabad", state: "Maharashtra", type: "K-12 CBSE", students: 1710, branches: 2 },
];

const LEAD_SOURCES = [
  "website_demo_form",
  "pricing_consultation",
  "website_contact_form",
  "template_showcase",
  "multi_branch_inquiry",
] as const;

const PLANS = ["essential-cloud", "growth-erp", "enterprise-campus"] as const;
const TEMPLATES = ["modern-cbse", "heritage-academy", "global-campus"] as const;

export function buildSalesDemoFixtures(): FictionalLeadSpec[] {
  // Exact target counts:
  // 48 leads (26 Exec A, 22 Exec B)
  // 22 linked prospects (12 Exec A, 10 Exec B)
  // 12 demo requests (7 Exec A, 5 Exec B)
  // 25 follow-up tasks (15 Exec A, 10 Exec B)
  // 5 onboarding records (3 Exec A, 2 Exec B)
  const statuses: Array<{
    status: SalesLeadStatus;
    prospectStage: SalesProspectStage | null;
    execKey: "A" | "B";
    createdDaysAgo: number;
    contactedAfterHours: number | null;
    qualifiedAfterDays: number | null;
  }> = [
    // --- Executive A (26 leads: 12 prospects, 14 pipeline early/closed) ---
    { status: "WON", prospectStage: "WON", execKey: "A", createdDaysAgo: 32, contactedAfterHours: 4, qualifiedAfterDays: 3 },
    { status: "WON", prospectStage: "WON", execKey: "A", createdDaysAgo: 28, contactedAfterHours: 6, qualifiedAfterDays: 4 },
    { status: "NEGOTIATION", prospectStage: "NEGOTIATION", execKey: "A", createdDaysAgo: 24, contactedAfterHours: 3, qualifiedAfterDays: 2 },
    { status: "PROPOSAL_SENT", prospectStage: "PROPOSAL_SENT", execKey: "A", createdDaysAgo: 21, contactedAfterHours: 5, qualifiedAfterDays: 3 },
    { status: "PROPOSAL_SENT", prospectStage: "PROPOSAL_SENT", execKey: "A", createdDaysAgo: 18, contactedAfterHours: 8, qualifiedAfterDays: 4 },
    { status: "DEMO_COMPLETED", prospectStage: "DEMO_COMPLETED", execKey: "A", createdDaysAgo: 16, contactedAfterHours: 4, qualifiedAfterDays: 2 },
    { status: "DEMO_COMPLETED", prospectStage: "DEMO_COMPLETED", execKey: "A", createdDaysAgo: 15, contactedAfterHours: 7, qualifiedAfterDays: 3 },
    { status: "DEMO_SCHEDULED", prospectStage: "DEMO_SCHEDULED", execKey: "A", createdDaysAgo: 13, contactedAfterHours: 5, qualifiedAfterDays: 2 },
    { status: "DEMO_SCHEDULED", prospectStage: "DEMO_SCHEDULED", execKey: "A", createdDaysAgo: 11, contactedAfterHours: 6, qualifiedAfterDays: 3 },
    { status: "QUALIFIED", prospectStage: "QUALIFIED", execKey: "A", createdDaysAgo: 9, contactedAfterHours: 4, qualifiedAfterDays: 2 },
    { status: "QUALIFIED", prospectStage: "QUALIFIED", execKey: "A", createdDaysAgo: 8, contactedAfterHours: 5, qualifiedAfterDays: 1 },
    { status: "QUALIFIED", prospectStage: "QUALIFIED", execKey: "A", createdDaysAgo: 7, contactedAfterHours: 3, qualifiedAfterDays: 2 },
    { status: "DEMO_REQUESTED", prospectStage: null, execKey: "A", createdDaysAgo: 6, contactedAfterHours: 5, qualifiedAfterDays: null },
    { status: "DEMO_REQUESTED", prospectStage: null, execKey: "A", createdDaysAgo: 5, contactedAfterHours: 4, qualifiedAfterDays: null },
    { status: "CONTACTED", prospectStage: null, execKey: "A", createdDaysAgo: 12, contactedAfterHours: 6, qualifiedAfterDays: null },
    { status: "CONTACTED", prospectStage: null, execKey: "A", createdDaysAgo: 10, contactedAfterHours: 9, qualifiedAfterDays: null },
    { status: "CONTACTED", prospectStage: null, execKey: "A", createdDaysAgo: 7, contactedAfterHours: 4, qualifiedAfterDays: null },
    { status: "CONTACTED", prospectStage: null, execKey: "A", createdDaysAgo: 4, contactedAfterHours: 3, qualifiedAfterDays: null },
    { status: "CONTACTED", prospectStage: null, execKey: "A", createdDaysAgo: 3, contactedAfterHours: 2, qualifiedAfterDays: null },
    { status: "ASSIGNED", prospectStage: null, execKey: "A", createdDaysAgo: 3, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "ASSIGNED", prospectStage: null, execKey: "A", createdDaysAgo: 2, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "ASSIGNED", prospectStage: null, execKey: "A", createdDaysAgo: 1, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "NEW", prospectStage: null, execKey: "A", createdDaysAgo: 1, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "NEW", prospectStage: null, execKey: "A", createdDaysAgo: 0, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "ON_HOLD", prospectStage: null, execKey: "A", createdDaysAgo: 22, contactedAfterHours: 10, qualifiedAfterDays: null },
    { status: "LOST", prospectStage: null, execKey: "A", createdDaysAgo: 26, contactedAfterHours: 12, qualifiedAfterDays: null },

    // --- Executive B (22 leads: 10 prospects, 12 pipeline early/closed) ---
    { status: "WON", prospectStage: "WON", execKey: "B", createdDaysAgo: 30, contactedAfterHours: 5, qualifiedAfterDays: 3 },
    { status: "NEGOTIATION", prospectStage: "NEGOTIATION", execKey: "B", createdDaysAgo: 25, contactedAfterHours: 4, qualifiedAfterDays: 3 },
    { status: "PROPOSAL_SENT", prospectStage: "PROPOSAL_SENT", execKey: "B", createdDaysAgo: 20, contactedAfterHours: 6, qualifiedAfterDays: 4 },
    { status: "DEMO_COMPLETED", prospectStage: "DEMO_COMPLETED", execKey: "B", createdDaysAgo: 17, contactedAfterHours: 5, qualifiedAfterDays: 2 },
    { status: "DEMO_SCHEDULED", prospectStage: "DEMO_SCHEDULED", execKey: "B", createdDaysAgo: 14, contactedAfterHours: 3, qualifiedAfterDays: 2 },
    { status: "DEMO_SCHEDULED", prospectStage: "DEMO_SCHEDULED", execKey: "B", createdDaysAgo: 12, contactedAfterHours: 8, qualifiedAfterDays: 3 },
    { status: "QUALIFIED", prospectStage: "QUALIFIED", execKey: "B", createdDaysAgo: 9, contactedAfterHours: 5, qualifiedAfterDays: 2 },
    { status: "QUALIFIED", prospectStage: "QUALIFIED", execKey: "B", createdDaysAgo: 8, contactedAfterHours: 4, qualifiedAfterDays: 2 },
    { status: "QUALIFIED", prospectStage: "QUALIFIED", execKey: "B", createdDaysAgo: 6, contactedAfterHours: 6, qualifiedAfterDays: 2 },
    { status: "ON_HOLD", prospectStage: "ON_HOLD", execKey: "B", createdDaysAgo: 19, contactedAfterHours: 9, qualifiedAfterDays: 4 },
    { status: "DEMO_REQUESTED", prospectStage: null, execKey: "B", createdDaysAgo: 5, contactedAfterHours: 4, qualifiedAfterDays: null },
    { status: "CONTACTED", prospectStage: null, execKey: "B", createdDaysAgo: 11, contactedAfterHours: 7, qualifiedAfterDays: null },
    { status: "CONTACTED", prospectStage: null, execKey: "B", createdDaysAgo: 6, contactedAfterHours: 4, qualifiedAfterDays: null },
    { status: "CONTACTED", prospectStage: null, execKey: "B", createdDaysAgo: 3, contactedAfterHours: 3, qualifiedAfterDays: null },
    { status: "ASSIGNED", prospectStage: null, execKey: "B", createdDaysAgo: 4, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "ASSIGNED", prospectStage: null, execKey: "B", createdDaysAgo: 2, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "ASSIGNED", prospectStage: null, execKey: "B", createdDaysAgo: 1, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "NEW", prospectStage: null, execKey: "B", createdDaysAgo: 1, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "NEW", prospectStage: null, execKey: "B", createdDaysAgo: 0, contactedAfterHours: null, qualifiedAfterDays: null },
    { status: "ON_HOLD", prospectStage: null, execKey: "B", createdDaysAgo: 23, contactedAfterHours: 14, qualifiedAfterDays: null },
    { status: "LOST", prospectStage: null, execKey: "B", createdDaysAgo: 29, contactedAfterHours: 11, qualifiedAfterDays: null },
    { status: "LOST", prospectStage: null, execKey: "B", createdDaysAgo: 27, contactedAfterHours: 16, qualifiedAfterDays: null },
  ];

  // 12 demo specs indexed by lead index (0..47)
  const demoMap = new Map<number, FictionalLeadSpec["demoSpec"]>([
    // Exec A (7 demos)
    [0, { status: "COMPLETED", demoType: "MULTI_BRANCH_EXECUTIVE", requestedOffsetDays: -18, confirmedOffsetHours: -420, preferredTimeSlot: "10:30 AM - 11:30 AM", timezone: "Asia/Kolkata", outcomeSummary: "Principal approved ERP + finance rollout.", notes: "Multi-campus fee & transport walkthrough completed." }],
    [3, { status: "COMPLETED", demoType: "PLATFORM_WALKTHROUGH", requestedOffsetDays: -10, confirmedOffsetHours: -220, preferredTimeSlot: "02:30 PM - 03:15 PM", timezone: "Asia/Kolkata", outcomeSummary: "Committee requested pricing proposal for Growth plan.", notes: "Demonstrated admissions + parent app." }],
    [5, { status: "CONFIRMED", demoType: "ERP_DEEP_DIVE", requestedOffsetDays: 2, confirmedOffsetHours: 48, preferredTimeSlot: "11:00 AM - 12:00 PM", timezone: "Asia/Kolkata", notes: "Deep dive on attendance, exams & report cards." }],
    [7, { status: "CONFIRMED", demoType: "PLATFORM_WALKTHROUGH", requestedOffsetDays: 1, confirmedOffsetHours: 26, preferredTimeSlot: "04:00 PM - 04:45 PM", timezone: "Asia/Kolkata", notes: "Board trustees attending session." }],
    [8, { status: "RESCHEDULED", demoType: "WEBSITE_AND_MOBILE", requestedOffsetDays: 4, confirmedOffsetHours: 96, rescheduledFromOffsetDays: -1, preferredTimeSlot: "11:30 AM - 12:15 PM", timezone: "Asia/Kolkata", notes: "Rescheduled per Principal request after board exams." }],
    [12, { status: "PENDING_CONFIRMATION", demoType: "PLATFORM_WALKTHROUGH", requestedOffsetDays: 3, preferredTimeSlot: "03:00 PM - 03:45 PM", timezone: "Asia/Kolkata", notes: "Awaiting slot confirmation from trustee office." }],
    [13, { status: "REQUESTED", demoType: "PLATFORM_WALKTHROUGH", requestedOffsetDays: 5, preferredTimeSlot: "10:30 AM - 11:15 AM", timezone: "Asia/Kolkata", notes: "Submitted from marketing template gallery." }],
    // Exec B (5 demos)
    [26, { status: "COMPLETED", demoType: "PLATFORM_WALKTHROUGH", requestedOffsetDays: -15, confirmedOffsetHours: -350, preferredTimeSlot: "11:00 AM - 11:45 AM", timezone: "Asia/Kolkata", outcomeSummary: "Decision positive; moved to onboarding packet.", notes: "Reviewed CBSE exam reports & library sync." }],
    [30, { status: "CONFIRMED", demoType: "MULTI_BRANCH_EXECUTIVE", requestedOffsetDays: 2, confirmedOffsetHours: 50, preferredTimeSlot: "12:00 PM - 01:00 PM", timezone: "Asia/Kolkata", notes: "Centralized multi-branch ledger demo." }],
    [31, { status: "PENDING_CONFIRMATION", demoType: "WEBSITE_AND_MOBILE", requestedOffsetDays: 4, preferredTimeSlot: "04:30 PM - 05:15 PM", timezone: "Asia/Kolkata", notes: "Confirming IT coordinator availability." }],
    [36, { status: "REQUESTED", demoType: "PLATFORM_WALKTHROUGH", requestedOffsetDays: 6, preferredTimeSlot: "11:00 AM - 11:45 AM", timezone: "Asia/Kolkata", notes: "Requested K-12 fee portal demo." }],
    [34, { status: "CANCELLED", demoType: "ERP_DEEP_DIVE", requestedOffsetDays: -4, cancellationReason: "Trustee travel postponed evaluation to next term.", preferredTimeSlot: "03:00 PM - 03:45 PM", timezone: "Asia/Kolkata", notes: "Cancelled cleanly; keep warm for next quarter." }],
  ]);

  // 25 follow-ups indexed by lead index (15 Exec A, 10 Exec B)
  // Mix of OVERDUE (<0h today), TODAY (0..5h), UPCOMING (+24..+192h), COMPLETED
  const followUpMap = new Map<number, FictionalLeadSpec["followUpSpecs"]>([
    // Exec A (15 tasks across leads 0..25)
    [0, [{ suffix: "a0", title: "Confirm final trustee sign-off for onboarding", followUpType: "CALL", priority: "HIGH", status: "COMPLETED", dueOffsetHours: -96, notes: "Signed agreement check.", outcomeNotes: "Signed packet received." }]],
    [1, [{ suffix: "a1", title: "Verify campus branch count with administrator", followUpType: "CALL", priority: "HIGH", status: "COMPLETED", dueOffsetHours: -72, notes: "Double-check 3 branch codes.", outcomeNotes: "All 3 branch codes confirmed." }]],
    [2, [{ suffix: "a2", title: "Review commercial terms & student tier quote", followUpType: "CALL", priority: "URGENT", status: "PENDING", dueOffsetHours: -48, notes: "Overdue proposal follow-up." }, { suffix: "a2b", title: "Send revised annual schedule summary", followUpType: "EMAIL", priority: "HIGH", status: "PENDING", dueOffsetHours: 2, notes: "Due today afternoon." }]],
    [3, [{ suffix: "a3", title: "Follow up on fee module compliance checklist", followUpType: "EMAIL", priority: "HIGH", status: "PENDING", dueOffsetHours: -28, notes: "Overdue follow-up for proposal." }]],
    [4, [{ suffix: "a4", title: "Walk through CBSE report card templates", followUpType: "DEMO_PREP", priority: "MEDIUM", status: "PENDING", dueOffsetHours: 3, notes: "Due today before trustee call." }]],
    [5, [{ suffix: "a5", title: "Share ERP deep-dive agenda PDF", followUpType: "EMAIL", priority: "MEDIUM", status: "PENDING", dueOffsetHours: -25, notes: "Send prior to session." }]],
    [7, [{ suffix: "a7", title: "Verify board demo dial-in participants", followUpType: "CALL", priority: "HIGH", status: "PENDING", dueOffsetHours: 4, notes: "Confirm 11 AM attendance today." }]],
    [9, [{ suffix: "a9", title: "Discovery follow-up on transport GPS requirements", followUpType: "CALL", priority: "MEDIUM", status: "PENDING", dueOffsetHours: -36, notes: "Buses + route notifications." }]],
    [10, [{ suffix: "a10", title: "Schedule initial platform overview demo", followUpType: "CALL", priority: "HIGH", status: "PENDING", dueOffsetHours: 1, notes: "Due today." }]],
    [12, [{ suffix: "a12", title: "Confirm preferred afternoon demo slot", followUpType: "CALL", priority: "MEDIUM", status: "PENDING", dueOffsetHours: 48, notes: "Pending calendar slot confirmation." }]],
    [14, [{ suffix: "a14", title: "Check existing spreadsheet migration volume", followUpType: "EMAIL", priority: "LOW", status: "PENDING", dueOffsetHours: 72, notes: "Ask about legacy CSV export." }]],
    [15, [{ suffix: "a15", title: "Send template preview links for school site", followUpType: "WHATSAPP", priority: "LOW", status: "COMPLETED", dueOffsetHours: -120, notes: "Share modern-cbse demo link.", outcomeNotes: "Principal liked modern-cbse layout." }]],
    [16, [{ suffix: "a16", title: "Qualify student strength & academic session start", followUpType: "CALL", priority: "MEDIUM", status: "PENDING", dueOffsetHours: 96, notes: "Next week follow-up." }]],
    [19, [{ suffix: "a19", title: "First outreach intro call", followUpType: "CALL", priority: "HIGH", status: "PENDING", dueOffsetHours: 120, notes: "Initial contact for newly assigned lead." }]],

    // Exec B (10 tasks across leads 26..47)
    [26, [{ suffix: "b0", title: "Verify onboarding info submission with trustee", followUpType: "CALL", priority: "HIGH", status: "COMPLETED", dueOffsetHours: -80, notes: "Confirm legal name & board.", outcomeNotes: "Profile submitted cleanly." }]],
    [27, [{ suffix: "b1", title: "Discuss multi-campus SLA questions", followUpType: "CALL", priority: "URGENT", status: "PENDING", dueOffsetHours: -52, notes: "Overdue negotiation call." }]],
    [28, [{ suffix: "b2", title: "Collect signed requirement sign-off", followUpType: "EMAIL", priority: "HIGH", status: "PENDING", dueOffsetHours: -30, notes: "Follow up on sent proposal." }]],
    [29, [{ suffix: "b3", title: "Send post-demo module summary", followUpType: "EMAIL", priority: "MEDIUM", status: "PENDING", dueOffsetHours: 2, notes: "Due today." }]],
    [30, [{ suffix: "b4", title: "Prepare sandbox credentials overview", followUpType: "DEMO_PREP", priority: "HIGH", status: "PENDING", dueOffsetHours: 4, notes: "Today demo prep." }]],
    [32, [{ suffix: "b6", title: "Confirm student & staff bracket", followUpType: "CALL", priority: "MEDIUM", status: "PENDING", dueOffsetHours: 48, notes: "Upcoming qualification check." }]],
    [33, [{ suffix: "b7", title: "Share library barcode compatibility note", followUpType: "EMAIL", priority: "LOW", status: "COMPLETED", dueOffsetHours: -110, notes: "Answer librarian query.", outcomeNotes: "Sent supported scanner spec." }]],
    [36, [{ suffix: "b10", title: "Confirm demo slot with founder", followUpType: "CALL", priority: "MEDIUM", status: "PENDING", dueOffsetHours: 72, notes: "Follow up on requested slot." }]],
    [37, [{ suffix: "b11", title: "Check decision maker contact details", followUpType: "CALL", priority: "LOW", status: "COMPLETED", dueOffsetHours: -140, notes: "Intro verification.", outcomeNotes: "Confirmed IT Lead email." }]],
    [40, [{ suffix: "b14", title: "Initial qualification call", followUpType: "CALL", priority: "MEDIUM", status: "PENDING", dueOffsetHours: 144, notes: "Upcoming check-in." }]],
  ]);

  // 5 onboarding records indexed by lead index (3 Exec A, 2 Exec B)
  const onboardingMap = new Map<number, FictionalLeadSpec["onboardingSpec"]>([
    [
      0,
      {
        stage: "PROVISIONING_PENDING",
        responsibleDepartment: "PLATFORM_OPERATIONS",
        checklist: {
          discoveryNotesVerified: true,
          schoolProfileCollected: true,
          campusStructureConfirmed: true,
          planAndModulesConfirmed: true,
          websiteTemplateSelected: true,
          primaryContactVerified: true,
          handoffPacketReviewed: true,
        },
        pendingRequirements: "Submitted to Super Admin / Platform Operations for tenant school provisioning.",
        notes: "All 7 intake items verified; awaiting production provisioning slot.",
      },
    ],
    [
      1,
      {
        stage: "ADMINISTRATIVE_REVIEW",
        responsibleDepartment: "SALES",
        checklist: {
          discoveryNotesVerified: true,
          schoolProfileCollected: true,
          campusStructureConfirmed: true,
          planAndModulesConfirmed: true,
          websiteTemplateSelected: true,
          primaryContactVerified: true,
          handoffPacketReviewed: false,
        },
        pendingRequirements: "Final review of 3-branch timetable import sheet before provisioning handoff.",
        notes: "Website preference set to heritage-academy.",
      },
    ],
    [
      2,
      {
        stage: "SCHOOL_INFO_COLLECTED",
        responsibleDepartment: "SALES",
        checklist: {
          discoveryNotesVerified: true,
          schoolProfileCollected: true,
          campusStructureConfirmed: false,
          planAndModulesConfirmed: true,
          websiteTemplateSelected: false,
          primaryContactVerified: true,
          handoffPacketReviewed: false,
        },
        pendingRequirements: "Confirm branch transport routes & school domain preference.",
        notes: "Collecting remaining campus metadata.",
      },
    ],
    [
      26,
      {
        stage: "PROVISIONING_PENDING",
        responsibleDepartment: "PLATFORM_OPERATIONS",
        checklist: {
          discoveryNotesVerified: true,
          schoolProfileCollected: true,
          campusStructureConfirmed: true,
          planAndModulesConfirmed: true,
          websiteTemplateSelected: true,
          primaryContactVerified: true,
          handoffPacketReviewed: true,
        },
        pendingRequirements: "Queued for Super Admin tenant activation and initial role seeding.",
        notes: "Completed sales intake handoff cleanly.",
      },
    ],
    [
      27,
      {
        stage: "REQUIREMENTS_RECORDED",
        responsibleDepartment: "SALES",
        checklist: {
          discoveryNotesVerified: true,
          schoolProfileCollected: false,
          campusStructureConfirmed: false,
          planAndModulesConfirmed: true,
          websiteTemplateSelected: false,
          primaryContactVerified: true,
          handoffPacketReviewed: false,
        },
        pendingRequirements: "Awaiting board affiliation code & principal verification details.",
        notes: "Initial onboarding packet opened.",
      },
    ],
  ]);

  return DEMO_SCHOOLS.map((school, idx) => {
    const spec = statuses[idx]!;
    const seq = String(idx + 1).padStart(3, "0");
    return {
      id: deterministicDemoUuid(`lead-${seq}`),
      referenceCode: `ARC-DEMO-L${seq}`,
      execKey: spec.execKey,
      schoolName: school.name,
      contactName: school.contact,
      email: `contact.${school.slug}@school-demo.example`,
      phone: `+91-90000-${String(10100 + idx).padStart(5, "0")}`,
      contactRole: school.role,
      city: school.city,
      stateProvince: school.state,
      schoolType: school.type,
      estimatedStudentCount: school.students,
      estimatedBranches: school.branches,
      inquiryType:
        school.branches >= 3
          ? "SCHOOL_GROUP"
          : idx % 4 === 1
            ? "PRICING_CONSULTATION"
            : idx % 5 === 3
              ? "TEMPLATE_INQUIRY"
              : idx % 6 === 2
                ? "CONTACT_INQUIRY"
                : "DEMO_REQUEST",
      status: spec.status,
      leadSource: LEAD_SOURCES[idx % LEAD_SOURCES.length]!,
      sourcePage: idx % 2 === 0 ? "/request-demo" : "/pricing",
      preferredContactMethod: idx % 3 === 0 ? "PHONE" : "EMAIL",
      productInterests:
        school.branches > 1
          ? ["school-erp", "multi-branch", "fees-accounting", "parent-mobile-app"]
          : ["school-erp", "fees-accounting", "admissions"],
      selectedPlanCode: PLANS[idx % PLANS.length]!,
      selectedTemplateSlug: TEMPLATES[idx % TEMPLATES.length]!,
      existingSoftware: idx % 2 === 0 ? "Spreadsheets & manual registers" : "Legacy desktop ERP",
      notes: `Fictional development demo record for ${school.name} (${school.type}, ~${school.students} students across ${school.branches} branch${school.branches > 1 ? "es" : ""}).`,
      createdDaysAgo: spec.createdDaysAgo,
      contactedAfterHours: spec.contactedAfterHours,
      prospectStage: spec.prospectStage,
      qualifiedAfterDays: spec.qualifiedAfterDays,
      demoSpec: demoMap.get(idx) ?? null,
      followUpSpecs: followUpMap.get(idx) ?? [],
      onboardingSpec: onboardingMap.get(idx) ?? null,
    };
  });
}

export async function runSalesDemoSeed(deps: {
  authPrisma: PrismaClient;
  adminPrisma: PrismaClient;
  bootstrapPgQuery: (sql: string, values: unknown[]) => Promise<void>;
  appPrisma: PrismaClient;
  hashPassword: (password: string) => Promise<string>;
  accountPasswords: Record<"A" | "B", string>;
}) {
  const { authPrisma, adminPrisma, bootstrapPgQuery, appPrisma, hashPassword, accountPasswords } = deps;

  const salesRole = await adminPrisma.role.findFirst({
    where: { key: "SALES_EXECUTIVE", context: "PLATFORM", schoolId: null },
    select: { id: true },
  });
  if (!salesRole) {
    throw new Error("System role SALES_EXECUTIVE was not found. Ensure DB migrations are deployed.");
  }

  const existingSuperAdminPm = await adminPrisma.platformRoleAssignment.findFirst({
    where: { status: "ACTIVE", role: { key: "SUPER_ADMIN", context: "PLATFORM" } },
    select: { membershipId: true },
  });

  // 1. Upsert Sales Executive A & B users, credentials, platform memberships & role assignments
  for (const account of SALES_DEMO_ACCOUNTS) {
    const passwordHash = await hashPassword(accountPasswords[account.key]);
    const normalizedEmail = account.email.trim().toLowerCase();

    await authPrisma.user.upsert({
      where: { id: account.userId },
      create: {
        id: account.userId,
        firstName: account.firstName,
        lastName: account.lastName,
        displayName: account.displayName,
        email: account.email,
        normalizedEmail,
        status: "ACTIVE",
        preferredLanguage: "en",
        timezone: "Asia/Kolkata",
        emailVerifiedAt: new Date(),
      },
      update: {
        firstName: account.firstName,
        lastName: account.lastName,
        displayName: account.displayName,
        email: account.email,
        normalizedEmail,
        status: "ACTIVE",
      },
    });

    await authPrisma.authCredential.upsert({
      where: { userId: account.userId },
      create: {
        id: deterministicDemoUuid(`cred-${account.key}`),
        userId: account.userId,
        passwordHash,
        passwordAlgorithm: "argon2id",
        credentialStatus: "ACTIVE",
        resetRequired: false,
        failedAttempts: 0,
      },
      update: {
        passwordHash,
        credentialStatus: "ACTIVE",
        resetRequired: false,
        failedAttempts: 0,
        lockedUntil: null,
        passwordChangedAt: new Date(),
      },
    });

    // platform_memberships enforces FORCE RLS with only SELECT for runtime roles; bootstrap locally
    await bootstrapPgQuery(
      `INSERT INTO "platform_memberships" ("id", "user_id", "type", "status", "created_at", "updated_at")
       VALUES ($1::uuid, $2::uuid, 'SALES_EXECUTIVE', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT ("user_id", "type") DO UPDATE
         SET "status" = 'ACTIVE', "updated_at" = CURRENT_TIMESTAMP`,
      [account.membershipId, account.userId],
    );

    const assignedByMembershipId = existingSuperAdminPm?.membershipId ?? account.membershipId;

    await bootstrapPgQuery(
      `INSERT INTO "platform_role_assignments" ("id", "membership_id", "role_id", "status", "assigned_by_membership_id", "reason", "created_at", "updated_at")
       VALUES ($1::uuid, $2::uuid, $3::uuid, 'ACTIVE', $4::uuid, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT ("id") DO UPDATE
         SET "status" = 'ACTIVE', "role_id" = EXCLUDED."role_id", "updated_at" = CURRENT_TIMESTAMP`,
      [
        account.roleAssignmentId,
        account.membershipId,
        salesRole.id,
        assignedByMembershipId,
        "Development sales demo fixture assignment",
      ],
    );
  }

  // 2. Seed all 48 fictional leads and connected records inside RLS platform transaction as Exec A runtime context
  const execA = SALES_DEMO_ACCOUNTS[0]!;
  const execB = SALES_DEMO_ACCOUNTS[1]!;
  const fixtures = buildSalesDemoFixtures();
  const now = new Date();
  const todayBase = new Date(now);
  todayBase.setHours(11, 0, 0, 0);

  await appPrisma.$transaction(
    async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_platform_membership_id', ${execA.membershipId}, true)`;
    await tx.$executeRaw`SELECT set_config('app.current_actor_id', ${execA.userId}, true)`;

    for (const item of fixtures) {
      const assignedUserId = item.execKey === "A" ? execA.userId : execB.userId;
      const createdAt = new Date(now.getTime() - item.createdDaysAgo * 24 * 60 * 60 * 1000);
      const pendingFollowUps = item.followUpSpecs.filter((f) => f.status === "PENDING");
      const earliestPendingDue =
        pendingFollowUps.length > 0
          ? new Date(
              Math.min(
                ...pendingFollowUps.map((f) =>
                  f.dueOffsetHours >= 0 && f.dueOffsetHours <= 8
                    ? todayBase.getTime() + f.dueOffsetHours * 3600 * 1000
                    : now.getTime() + f.dueOffsetHours * 3600 * 1000,
                ),
              ),
            )
          : null;

      await tx.salesLead.upsert({
        where: { id: item.id },
        create: {
          id: item.id,
          referenceCode: item.referenceCode,
          inquiryType: item.inquiryType,
          status: item.status,
          contactName: item.contactName,
          email: item.email,
          phone: item.phone,
          contactRole: item.contactRole,
          schoolName: item.schoolName,
          city: item.city,
          stateProvince: item.stateProvince,
          schoolType: item.schoolType,
          estimatedStudentCount: item.estimatedStudentCount,
          estimatedBranches: item.estimatedBranches,
          productInterests: item.productInterests,
          selectedPlanCode: item.selectedPlanCode,
          selectedTemplateSlug: item.selectedTemplateSlug,
          existingSoftware: item.existingSoftware,
          preferredContactMethod: item.preferredContactMethod,
          notes: item.notes,
          leadSource: item.leadSource,
          sourcePage: item.sourcePage,
          assignedToUserId: assignedUserId,
          followUpAt: earliestPendingDue,
          lostReason:
            item.status === "LOST"
              ? "School deferred software replacement until next academic cycle."
              : null,
          privacyNoticeAccepted: true,
          promotionalConsent: false,
          idempotencyKey: `demo-seed-${item.referenceCode.toLowerCase()}`,
          createdAt,
        },
        update: {
          assignedToUserId: assignedUserId,
          status: item.status,
          followUpAt: earliestPendingDue,
          schoolName: item.schoolName,
          city: item.city,
          stateProvince: item.stateProvince,
        },
      });

      const consentId = deterministicDemoUuid(`consent-${item.id}`);
      const existingConsent = await tx.leadConsentRecord.findUnique({ where: { id: consentId }, select: { id: true } });
      if (!existingConsent) {
        await tx.leadConsentRecord.create({
          data: {
            id: consentId,
            leadId: item.id,
            email: item.email,
            purpose: "privacy_notice",
            granted: true,
            policyVersion: "demo-2027.1",
            capturedAt: createdAt,
          },
        });
      }

      const initActId = deterministicDemoUuid(`act-init-${item.id}`);
      if (!(await tx.salesLeadActivity.findUnique({ where: { id: initActId }, select: { id: true } }))) {
        await tx.salesLeadActivity.create({
          data: {
            id: initActId,
            leadId: item.id,
            actorUserId: assignedUserId,
            activityType: "LEAD_ASSIGNED",
            newStatus: item.status === "NEW" ? "NEW" : "ASSIGNED",
            summary: `Lead assigned to ${item.execKey === "A" ? execA.displayName : execB.displayName}.`,
            createdAt,
          },
        });
      }

      if (item.contactedAfterHours !== null) {
        const contactAt = new Date(createdAt.getTime() + item.contactedAfterHours * 3600 * 1000);
        const contactActId = deterministicDemoUuid(`act-contact-${item.id}`);
        if (!(await tx.salesLeadActivity.findUnique({ where: { id: contactActId }, select: { id: true } }))) {
          await tx.salesLeadActivity.create({
            data: {
              id: contactActId,
              leadId: item.id,
              actorUserId: assignedUserId,
              activityType: "STATUS_CHANGE",
              previousStatus: "ASSIGNED",
              newStatus: "CONTACTED",
              summary: `Initial qualification call completed with ${item.contactName}.`,
              createdAt: contactAt,
            },
          });
        }
      }

      let prospectId: string | null = null;
      if (item.prospectStage) {
        prospectId = deterministicDemoUuid(`prospect-${item.id}`);
        const convertedAt = new Date(
          createdAt.getTime() + (item.qualifiedAfterDays ?? 2) * 24 * 60 * 60 * 1000,
        );
        await tx.salesProspect.upsert({
          where: { id: prospectId },
          create: {
            id: prospectId,
            referenceCode: item.referenceCode.replace("-L", "-P"),
            leadId: item.id,
            stage: item.prospectStage,
            schoolName: item.schoolName,
            contactName: item.contactName,
            contactEmail: item.email,
            contactPhone: item.phone,
            requirementsSummary: `${item.schoolType} school (${item.estimatedStudentCount} students, ${item.estimatedBranches} branch(es)) evaluating ${item.productInterests.join(", ")}.`,
            productInterests: item.productInterests,
            estimatedStudentCount: item.estimatedStudentCount,
            estimatedBranches: item.estimatedBranches,
            selectedPlanCode: item.selectedPlanCode,
            selectedTemplateSlug: item.selectedTemplateSlug,
            targetTimeline: "Academic Session 2027-28",
            notes: `Qualified opportunity managed by Executive ${item.execKey}.`,
            assignedToUserId: assignedUserId,
            lastInteractionAt: convertedAt,
            nextFollowUpAt: earliestPendingDue,
            convertedByUserId: assignedUserId,
            convertedAt,
          },
          update: {
            stage: item.prospectStage,
            assignedToUserId: assignedUserId,
            nextFollowUpAt: earliestPendingDue,
          },
        });

        const qualActId = deterministicDemoUuid(`act-qual-${item.id}`);
        if (!(await tx.salesLeadActivity.findUnique({ where: { id: qualActId }, select: { id: true } }))) {
          await tx.salesLeadActivity.create({
            data: {
              id: qualActId,
              leadId: item.id,
              prospectId,
              actorUserId: assignedUserId,
              activityType: "PROSPECT_CONVERTED",
              previousStatus: "CONTACTED",
              newStatus: "QUALIFIED",
              summary: `Lead qualified and converted to prospect ${item.referenceCode.replace("-L", "-P")}.`,
              createdAt: convertedAt,
            },
          });
        }
      }

      if (item.demoSpec) {
        const dSpec = item.demoSpec;
        const demoId = deterministicDemoUuid(`demo-${item.id}`);
        const requestedDate = new Date(todayBase.getTime() + dSpec.requestedOffsetDays * 24 * 60 * 60 * 1000);
        const confirmedAt =
          dSpec.confirmedOffsetHours !== undefined
            ? new Date(todayBase.getTime() + dSpec.confirmedOffsetHours * 3600 * 1000)
            : null;
        const rescheduledFrom =
          dSpec.rescheduledFromOffsetDays !== undefined
            ? new Date(todayBase.getTime() + dSpec.rescheduledFromOffsetDays * 24 * 60 * 60 * 1000)
            : null;

        await tx.salesDemoRequest.upsert({
          where: { id: demoId },
          create: {
            id: demoId,
            referenceCode: item.referenceCode.replace("-L", "-D"),
            leadId: item.id,
            prospectId,
            assignedToUserId: assignedUserId,
            demoType: dSpec.demoType,
            status: dSpec.status,
            requestedDate,
            preferredTimeSlot: dSpec.preferredTimeSlot,
            timezone: dSpec.timezone,
            confirmedAt,
            rescheduledFrom,
            completedAt: dSpec.status === "COMPLETED" ? confirmedAt ?? requestedDate : null,
            cancelledAt: dSpec.status === "CANCELLED" ? now : null,
            cancellationReason: dSpec.cancellationReason ?? null,
            requirementsSummary: `${item.schoolType} · ${item.productInterests.join(", ")}`,
            notes: dSpec.notes,
            outcomeSummary: dSpec.outcomeSummary ?? null,
          },
          update: {
            status: dSpec.status,
            assignedToUserId: assignedUserId,
            prospectId,
            requestedDate,
            confirmedAt,
          },
        });
      }

      for (const fSpec of item.followUpSpecs) {
        const taskId = deterministicDemoUuid(`task-${item.id}-${fSpec.suffix}`);
        const dueAt =
          fSpec.dueOffsetHours >= 0 && fSpec.dueOffsetHours <= 8
            ? new Date(todayBase.getTime() + fSpec.dueOffsetHours * 3600 * 1000)
            : new Date(now.getTime() + fSpec.dueOffsetHours * 3600 * 1000);

        await tx.salesFollowUpTask.upsert({
          where: { id: taskId },
          create: {
            id: taskId,
            leadId: item.id,
            prospectId,
            assignedToUserId: assignedUserId,
            title: fSpec.title,
            followUpType: fSpec.followUpType,
            priority: fSpec.priority,
            status: fSpec.status,
            notes: fSpec.notes,
            outcomeNotes: fSpec.outcomeNotes ?? null,
            dueAt,
            completedAt: fSpec.status === "COMPLETED" ? new Date(dueAt.getTime() + 1800 * 1000) : null,
          },
          update: {
            status: fSpec.status,
            assignedToUserId: assignedUserId,
            prospectId,
            dueAt,
          },
        });
      }

      if (item.onboardingSpec) {
        const oSpec = item.onboardingSpec;
        const onbId = deterministicDemoUuid(`onb-${item.id}`);
        await tx.salesSchoolOnboarding.upsert({
          where: { id: onbId },
          create: {
            id: onbId,
            referenceCode: item.referenceCode.replace("-L", "-O"),
            leadId: item.id,
            prospectId,
            assignedToUserId: assignedUserId,
            stage: oSpec.stage,
            responsibleDepartment: oSpec.responsibleDepartment,
            schoolName: item.schoolName,
            requirementsJson: {
              educationBoard: item.schoolType,
              schoolType: item.schoolType,
              estimatedStudentCount: item.estimatedStudentCount,
              estimatedBranches: item.estimatedBranches,
              selectedPlanCode: item.selectedPlanCode,
              selectedTemplateSlug: item.selectedTemplateSlug,
              modules: item.productInterests,
            },
            checklistJson: oSpec.checklist,
            pendingRequirements: oSpec.pendingRequirements,
            notes: oSpec.notes,
            submittedForReviewAt:
              oSpec.stage === "ADMINISTRATIVE_REVIEW" || oSpec.stage === "PROVISIONING_PENDING"
                ? now
                : null,
          },
          update: {
            stage: oSpec.stage,
            responsibleDepartment: oSpec.responsibleDepartment,
            assignedToUserId: assignedUserId,
            prospectId,
            checklistJson: oSpec.checklist,
          },
        });
      }
    }
  },
    { maxWait: 10000, timeout: 60000 },
  );

  return {
    accounts: SALES_DEMO_ACCOUNTS.length,
    leads: fixtures.length,
    prospects: fixtures.filter((f) => f.prospectStage !== null).length,
    demos: fixtures.filter((f) => f.demoSpec !== null).length,
    followUps: fixtures.reduce((sum, f) => sum + f.followUpSpecs.length, 0),
    onboardings: fixtures.filter((f) => f.onboardingSpec !== null).length,
  };
}
