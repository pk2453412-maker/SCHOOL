import type { CertificateTemplateKey, CertificateType } from "../types/index";

export interface CertificateVariableDef {
  key: string;
  label: string;
  category: "student" | "school" | "academic" | "certificate" | "signatory";
  sampleValue: string;
  requiredForOfficial?: boolean;
}

export const CERTIFICATE_VARIABLES: readonly CertificateVariableDef[] = [
  { key: "student.fullName", label: "Student Full Name", category: "student", sampleValue: "Aarav Sharma", requiredForOfficial: true },
  { key: "student.admissionNumber", label: "Admission Number", category: "student", sampleValue: "SPS26-0001", requiredForOfficial: true },
  { key: "student.rollNumber", label: "Roll Number", category: "student", sampleValue: "01" },
  { key: "student.className", label: "Class / Grade", category: "student", sampleValue: "Class 5" },
  { key: "student.sectionName", label: "Section", category: "student", sampleValue: "Section A" },
  { key: "student.classSection", label: "Class & Section", category: "student", sampleValue: "Class 5 (Section A)" },
  { key: "student.branchName", label: "Branch / Campus", category: "student", sampleValue: "Main Campus" },
  { key: "student.admissionDate", label: "Admission Date", category: "student", sampleValue: "2026-04-06" },
  { key: "school.name", label: "School Name", category: "school", sampleValue: "Sunrise Public School", requiredForOfficial: true },
  { key: "school.legalName", label: "Legal Institution Name", category: "school", sampleValue: "Sunrise Public School" },
  { key: "school.code", label: "School Code", category: "school", sampleValue: "SPS-DEMO-001" },
  { key: "school.address", label: "School Address", category: "school", sampleValue: "Demo Campus Road, Patna, Bihar 800001" },
  { key: "school.phone", label: "School Phone", category: "school", sampleValue: "+91 612 220 0100" },
  { key: "school.email", label: "School Email", category: "school", sampleValue: "office@sunriseschool.example" },
  { key: "school.educationBoard", label: "Education Board", category: "school", sampleValue: "CBSE" },
  { key: "school.affiliationNumber", label: "Affiliation Number", category: "school", sampleValue: "AFF-DEMO-01" },
  { key: "academicSession.name", label: "Academic Session", category: "academic", sampleValue: "2026–2027" },
  { key: "certificate.number", label: "Certificate Number", category: "certificate", sampleValue: "CERT-2026-0001", requiredForOfficial: true },
  { key: "certificate.issueDate", label: "Issue Date", category: "certificate", sampleValue: "2026-12-17", requiredForOfficial: true },
  { key: "certificate.purpose", label: "Purpose", category: "certificate", sampleValue: "Bank / Scholarship Verification" },
  { key: "certificate.achievement", label: "Achievement / Distinction", category: "certificate", sampleValue: "First Rank in Annual Science Olympiad" },
  { key: "certificate.eventName", label: "Event / Program Name", category: "certificate", sampleValue: "Inter-School STEM Symposium 2026" },
  { key: "certificate.eventDate", label: "Event Date", category: "certificate", sampleValue: "2026-11-14" },
  { key: "certificate.remarks", label: "Official Remarks", category: "certificate", sampleValue: "Verified by school academic office." },
  { key: "signatory.name", label: "Signatory Name", category: "signatory", sampleValue: "Dr. Meena Rao" },
  { key: "signatory.designation", label: "Signatory Designation", category: "signatory", sampleValue: "Principal", requiredForOfficial: true },
] as const;

export const ALLOWED_CERTIFICATE_VARIABLE_KEYS = new Set(CERTIFICATE_VARIABLES.map((v) => v.key));

export type CertificateCategoryGroup = "STATUTORY" | "ACADEMIC_ENROLLMENT" | "ACHIEVEMENT_AWARD" | "CUSTOM";

export interface CertificateTypeCatalogEntry {
  type: CertificateType;
  label: string;
  group: CertificateCategoryGroup;
  description: string;
  requiresApproval: boolean;
  requiresActiveEnrollment: boolean;
  recommendedTemplateKey: CertificateTemplateKey;
  defaultTitle: string;
  defaultIntro: string;
  defaultBodyTemplate: string;
  defaultClosing: string;
  relevantFields: Array<
    "admissionNumber" | "classSection" | "academicSession" | "branchName" | "admissionDate" | "purpose" | "achievement" | "eventName" | "eventDate" | "remarks"
  >;
  requiredVariables: string[];
}

export const CERTIFICATE_TYPE_CATALOG: readonly CertificateTypeCatalogEntry[] = [
  {
    type: "BONAFIDE",
    label: "Bonafide Certificate",
    group: "STATUTORY",
    description: "Official verification of current student enrollment and campus placement.",
    requiresApproval: true,
    requiresActiveEnrollment: true,
    recommendedTemplateKey: "classic-institutional",
    defaultTitle: "BONAFIDE CERTIFICATE",
    defaultIntro: "TO WHOMSOEVER IT MAY CONCERN",
    defaultBodyTemplate:
      "This is to certify that {{student.fullName}}, holding Admission Number {{student.admissionNumber}}, is a bonafide student of {{school.name}}, enrolled in {{student.classSection}} for the academic session {{academicSession.name}}. This certificate is issued upon request for {{certificate.purpose}}.",
    defaultClosing: "Issued on the basis of verified school enrollment records.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "branchName", "purpose", "remarks"],
    requiredVariables: ["student.fullName", "student.admissionNumber", "student.classSection", "academicSession.name"],
  },
  {
    type: "TRANSFER",
    label: "Transfer Certificate",
    group: "STATUTORY",
    description: "Structured school transfer record subject to administrative review and approval.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "formal-letterhead",
    defaultTitle: "TRANSFER CERTIFICATE",
    defaultIntro: "OFFICIAL ACADEMIC TRANSFER RECORD",
    defaultBodyTemplate:
      "This is to record that {{student.fullName}} (Admission No: {{student.admissionNumber}}) was admitted to {{school.name}} on {{student.admissionDate}} and was last placed in {{student.classSection}} during the {{academicSession.name}} academic session. Academic and administrative dues have been verified according to school records.",
    defaultClosing: "Issued under the authority of the School Administration Office.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "branchName", "admissionDate", "remarks"],
    requiredVariables: ["student.fullName", "student.admissionNumber", "student.admissionDate"],
  },
  {
    type: "SCHOOL_LEAVING",
    label: "School Leaving Certificate",
    group: "STATUTORY",
    description: "Formal leaving statement confirming enrollment period and academic placement.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "formal-letterhead",
    defaultTitle: "SCHOOL LEAVING CERTIFICATE",
    defaultIntro: "OFFICIAL INSTITUTIONAL RECORD",
    defaultBodyTemplate:
      "Certified that {{student.fullName}}, Admission Number {{student.admissionNumber}}, attended {{school.name}} ({{student.branchName}}) from {{student.admissionDate}} in {{student.classSection}} during academic session {{academicSession.name}}.",
    defaultClosing: "We extend our best wishes for the student's future academic endeavors.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "branchName", "admissionDate", "remarks"],
    requiredVariables: ["student.fullName", "student.admissionNumber", "student.admissionDate"],
  },
  {
    type: "ENROLLMENT_CONFIRMATION",
    label: "Enrollment Confirmation",
    group: "ACADEMIC_ENROLLMENT",
    description: "Confirms active admission and class placement for the selected academic session.",
    requiresApproval: true,
    requiresActiveEnrollment: true,
    recommendedTemplateKey: "classic-institutional",
    defaultTitle: "ENROLLMENT CONFIRMATION",
    defaultIntro: "ACADEMIC OFFICE CONFIRMATION",
    defaultBodyTemplate:
      "This confirms that {{student.fullName}} (Admission No: {{student.admissionNumber}}) holds an active enrollment at {{school.name}} in {{student.classSection}} for the {{academicSession.name}} academic session.",
    defaultClosing: "Verified against the school student register.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "branchName", "admissionDate"],
    requiredVariables: ["student.fullName", "student.admissionNumber", "student.classSection"],
  },
  {
    type: "CHARACTER",
    label: "Character Certificate",
    group: "STATUTORY",
    description: "Attests student conduct and institutional standing during their period of study.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "classic-institutional",
    defaultTitle: "CHARACTER CERTIFICATE",
    defaultIntro: "TO WHOMSOEVER IT MAY CONCERN",
    defaultBodyTemplate:
      "This is to certify that {{student.fullName}} (Admission No: {{student.admissionNumber}}) is a student of {{school.name}} in {{student.classSection}} ({{academicSession.name}}). During their period of study at this institution, their conduct and general bearing have been found commendable.",
    defaultClosing: "We wish them continued success in all future pursuits.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "branchName", "remarks"],
    requiredVariables: ["student.fullName", "student.admissionNumber"],
  },
  {
    type: "STUDY",
    label: "Study Certificate",
    group: "ACADEMIC_ENROLLMENT",
    description: "Verifies period of study and class placement at the campus.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "modern-minimal",
    defaultTitle: "STUDY CERTIFICATE",
    defaultIntro: "ACADEMIC STUDY VERIFICATION",
    defaultBodyTemplate:
      "This is to certify that {{student.fullName}}, Admission Number {{student.admissionNumber}}, has pursued regular studies at {{school.name}} in {{student.classSection}} for the academic session {{academicSession.name}}.",
    defaultClosing: "Issued for verified educational documentation purposes.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "branchName", "admissionDate", "purpose"],
    requiredVariables: ["student.fullName", "student.admissionNumber", "academicSession.name"],
  },
  {
    type: "ACHIEVEMENT",
    label: "Achievement Certificate",
    group: "ACHIEVEMENT_AWARD",
    description: "Honors notable student accomplishments across school programs.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "contemporary-achievement",
    defaultTitle: "CERTIFICATE OF ACHIEVEMENT",
    defaultIntro: "PROUDLY PRESENTED TO",
    defaultBodyTemplate:
      "In recognition of {{certificate.achievement}} during {{certificate.eventName}} held on {{certificate.eventDate}}, {{school.name}} proudly presents this Certificate of Achievement to {{student.fullName}} of {{student.classSection}}.",
    defaultClosing: "Awarded in appreciation of dedication and excellence.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "achievement", "eventName", "eventDate", "remarks"],
    requiredVariables: ["student.fullName", "certificate.achievement"],
  },
  {
    type: "PARTICIPATION",
    label: "Participation Certificate",
    group: "ACHIEVEMENT_AWARD",
    description: "Recognizes active student participation in workshops, competitions, and events.",
    requiresApproval: false,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "creative-participation",
    defaultTitle: "CERTIFICATE OF PARTICIPATION",
    defaultIntro: "THIS CERTIFICATE IS PRESENTED TO",
    defaultBodyTemplate:
      "{{student.fullName}} ({{student.classSection}}, Admission No: {{student.admissionNumber}}) actively participated in {{certificate.eventName}} held on {{certificate.eventDate}} under the auspices of {{school.name}}.",
    defaultClosing: "Presented with appreciation for enthusiastic engagement.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "eventName", "eventDate", "remarks"],
    requiredVariables: ["student.fullName", "certificate.eventName"],
  },
  {
    type: "ACADEMIC_EXCELLENCE",
    label: "Academic Excellence Certificate",
    group: "ACHIEVEMENT_AWARD",
    description: "Celebrates verified academic honors, top standings, and scholastic distinction.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "royal-academic",
    defaultTitle: "CERTIFICATE OF ACADEMIC EXCELLENCE",
    defaultIntro: "IN HONOR OF SCHOLASTIC DISTINCTION",
    defaultBodyTemplate:
      "This Certificate of Academic Excellence is conferred upon {{student.fullName}} of {{student.classSection}} (Admission No: {{student.admissionNumber}}) for {{certificate.achievement}} during the {{academicSession.name}} academic session at {{school.name}}.",
    defaultClosing: "Recognized by the Academic Council and School Leadership.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "achievement", "remarks"],
    requiredVariables: ["student.fullName", "certificate.achievement", "academicSession.name"],
  },
  {
    type: "SPORTS_ACHIEVEMENT",
    label: "Sports Achievement Certificate",
    group: "ACHIEVEMENT_AWARD",
    description: "Awards athletic achievement, tournaments, and sportsmanship.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "sports-excellence",
    defaultTitle: "SPORTS ACHIEVEMENT CERTIFICATE",
    defaultIntro: "ATHLETIC MERIT & SPORTSMANSHIP",
    defaultBodyTemplate:
      "Awarded to {{student.fullName}} ({{student.classSection}}) for {{certificate.achievement}} in {{certificate.eventName}} on {{certificate.eventDate}}, representing {{school.name}} with distinction and sportsmanship.",
    defaultClosing: "Awarded by the Department of Physical Education & Athletics.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "achievement", "eventName", "eventDate"],
    requiredVariables: ["student.fullName", "certificate.achievement", "certificate.eventName"],
  },
  {
    type: "ATTENDANCE",
    label: "Attendance Certificate",
    group: "ACADEMIC_ENROLLMENT",
    description: "Recognizes exemplary regularity and punctual attendance across a term or session.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "emerald-heritage",
    defaultTitle: "CERTIFICATE OF ATTENDANCE",
    defaultIntro: "IN RECOGNITION OF EXEMPLARY REGULARITY",
    defaultBodyTemplate:
      "Presented to {{student.fullName}} of {{student.classSection}} (Admission No: {{student.admissionNumber}}) in recognition of outstanding attendance and punctuality at {{school.name}} during the {{academicSession.name}} academic session.",
    defaultClosing: "Commended for consistent commitment to learning.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "remarks"],
    requiredVariables: ["student.fullName", "academicSession.name"],
  },
  {
    type: "COURSE_COMPLETION",
    label: "Course Completion Certificate",
    group: "ACADEMIC_ENROLLMENT",
    description: "Certifies completion of a structured module, workshop, or academic course.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "navy-gold",
    defaultTitle: "CERTIFICATE OF COMPLETION",
    defaultIntro: "THIS IS TO CERTIFY THAT",
    defaultBodyTemplate:
      "{{student.fullName}} ({{student.classSection}}, Admission No: {{student.admissionNumber}}) has successfully completed {{certificate.eventName}} conducted at {{school.name}} on {{certificate.eventDate}}.",
    defaultClosing: "Verified by the Academic Coordinator and School Office.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "eventName", "eventDate", "achievement"],
    requiredVariables: ["student.fullName", "certificate.eventName"],
  },
  {
    type: "MERIT",
    label: "Merit Certificate",
    group: "ACHIEVEMENT_AWARD",
    description: "Honors high merit in scholastic or co-curricular evaluations.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "academic-merit",
    defaultTitle: "CERTIFICATE OF MERIT",
    defaultIntro: "AWARDED FOR DISTINGUISHED MERIT",
    defaultBodyTemplate:
      "This Certificate of Merit is awarded to {{student.fullName}} of {{student.classSection}} (Admission No: {{student.admissionNumber}}) at {{school.name}} for {{certificate.achievement}} in the {{academicSession.name}} session.",
    defaultClosing: "Presented with commendation from the Faculty and Principal.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "achievement", "eventName", "remarks"],
    requiredVariables: ["student.fullName", "certificate.achievement"],
  },
  {
    type: "APPRECIATION",
    label: "Appreciation Certificate",
    group: "ACHIEVEMENT_AWARD",
    description: "Expresses institutional appreciation for leadership, service, or volunteerism.",
    requiresApproval: false,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "elegant-serif",
    defaultTitle: "CERTIFICATE OF APPRECIATION",
    defaultIntro: "WITH SINCERE APPRECIATION TO",
    defaultBodyTemplate:
      "{{school.name}} gratefully recognizes {{student.fullName}} ({{student.classSection}}) for {{certificate.achievement}} during {{certificate.eventName}} in the {{academicSession.name}} academic year.",
    defaultClosing: "Thank you for your exemplary contribution to the school community.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "achievement", "eventName", "eventDate"],
    requiredVariables: ["student.fullName", "certificate.achievement"],
  },
  {
    type: "CONDUCT",
    label: "Conduct Certificate",
    group: "STATUTORY",
    description: "Official statement verifying student discipline and general conduct.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "classic-institutional",
    defaultTitle: "CONDUCT CERTIFICATE",
    defaultIntro: "OFFICIAL CONDUCT STATEMENT",
    defaultBodyTemplate:
      "This is to certify that {{student.fullName}} (Admission No: {{student.admissionNumber}}), a student of {{student.classSection}} at {{school.name}} during {{academicSession.name}}, has maintained satisfactory discipline and good conduct according to school records.",
    defaultClosing: "Issued upon verified administrative review.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "branchName", "remarks"],
    requiredVariables: ["student.fullName", "student.admissionNumber"],
  },
  {
    type: "CUSTOM",
    label: "Custom Certificate",
    group: "CUSTOM",
    description: "School-customized certificate template using safe approved variables.",
    requiresApproval: true,
    requiresActiveEnrollment: false,
    recommendedTemplateKey: "traditional-ornamental",
    defaultTitle: "CERTIFICATE",
    defaultIntro: "THIS IS TO CERTIFY THAT",
    defaultBodyTemplate:
      "{{student.fullName}} (Admission No: {{student.admissionNumber}}, {{student.classSection}}) of {{school.name}} is recognized for {{certificate.achievement}} during the {{academicSession.name}} academic session.",
    defaultClosing: "Issued under the authorized seal of the institution.",
    relevantFields: ["admissionNumber", "classSection", "academicSession", "branchName", "purpose", "achievement", "eventName", "eventDate", "remarks"],
    requiredVariables: ["student.fullName"],
  },
] as const;

export function getCertificateCatalogEntry(type: CertificateType): CertificateTypeCatalogEntry {
  return CERTIFICATE_TYPE_CATALOG.find((item) => item.type === type) ?? CERTIFICATE_TYPE_CATALOG[0]!;
}

export function sanitizeCertificatePlainText(input: string): string {
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/javascript:/gi, "")
    .replace(/\u0000/g, "")
    .trim();
}

export interface CertificateVariableContext {
  "student.fullName": string;
  "student.admissionNumber": string;
  "student.rollNumber"?: string | null;
  "student.className"?: string | null;
  "student.sectionName"?: string | null;
  "student.classSection"?: string | null;
  "student.branchName"?: string | null;
  "student.admissionDate"?: string | null;
  "school.name": string;
  "school.legalName"?: string | null;
  "school.code": string;
  "school.address"?: string | null;
  "school.phone"?: string | null;
  "school.email"?: string | null;
  "school.educationBoard"?: string | null;
  "school.affiliationNumber"?: string | null;
  "academicSession.name"?: string | null;
  "certificate.number": string;
  "certificate.issueDate": string;
  "certificate.purpose"?: string | null;
  "certificate.achievement"?: string | null;
  "certificate.eventName"?: string | null;
  "certificate.eventDate"?: string | null;
  "certificate.remarks"?: string | null;
  "signatory.name"?: string | null;
  "signatory.designation": string;
}

export function interpolateCertificateText(
  templateText: string,
  context: CertificateVariableContext,
): {
  renderedText: string;
  referencedKeys: string[];
  missingKeys: string[];
  unknownKeys: string[];
} {
  const sanitized = sanitizeCertificatePlainText(templateText);
  const referencedKeys: string[] = [];
  const missingKeys: string[] = [];
  const unknownKeys: string[] = [];

  const renderedText = sanitized.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, rawKey: string) => {
    if (!ALLOWED_CERTIFICATE_VARIABLE_KEYS.has(rawKey)) {
      unknownKeys.push(rawKey);
      return `[${rawKey}]`;
    }
    referencedKeys.push(rawKey);
    const val = context[rawKey as keyof CertificateVariableContext];
    if (val === null || val === undefined || String(val).trim() === "") {
      missingKeys.push(rawKey);
      return `[Missing: ${rawKey}]`;
    }
    return sanitizeCertificatePlainText(String(val));
  });

  return {
    renderedText,
    referencedKeys: [...new Set(referencedKeys)],
    missingKeys: [...new Set(missingKeys)],
    unknownKeys: [...new Set(unknownKeys)],
  };
}
