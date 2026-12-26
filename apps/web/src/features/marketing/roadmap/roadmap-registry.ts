import type { LocalizedText } from "@/features/marketing/localization";

export type RoadmapStatus =
  | "EXPLORING"
  | "PLANNED"
  | "IN_DEVELOPMENT"
  | "PREVIEW"
  | "RELEASED";

export type RoadmapProductCategory =
  | "School ERP"
  | "Website Studio"
  | "Mobile Apps"
  | "Trust & Platform"
  | "Learning & Docs";

export interface RoadmapItem {
  id: string;
  title: LocalizedText;
  slug: string;
  publicDescription: LocalizedText;
  productCategory: RoadmapProductCategory;
  status: RoadmapStatus;
  targetWindowLabel?: string;
  relatedReleaseHref?: string;
  relatedDocsHref?: string;
  publicVisible: boolean;
  approvalStatus: "APPROVED" | "DRAFT";
  updatedAt: string;
}

export const ROADMAP_STATUS_META: Record<
  RoadmapStatus,
  { label: LocalizedText; badgeClass: string }
> = {
  RELEASED: {
    label: { en: "Released (Monorepo Source)", hi: "रिलीज़ (स्रोत कोड तैयार)" },
    badgeClass: "border-[#BCE6CB] bg-[#ECFDF3] text-[#0F3B24]",
  },
  PREVIEW: {
    label: { en: "Architecture Preview", hi: "आर्किटेक्चर प्रीव्यू" },
    badgeClass: "border-[#E3B252] bg-[#FFCB70]/35 text-[#3D2800]",
  },
  IN_DEVELOPMENT: {
    label: { en: "In Active Engineering", hi: "विकास प्रक्रिया में" },
    badgeClass: "border-[#1746D1]/40 bg-[#EFF5FF] text-[#1746D1]",
  },
  PLANNED: {
    label: { en: "Planned", hi: "नियोजित" },
    badgeClass: "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38]",
  },
  EXPLORING: {
    label: { en: "Exploring", hi: "अन्वेषण" },
    badgeClass: "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]",
  },
};

export const PUBLIC_ROADMAP_ITEMS: readonly RoadmapItem[] = [
  {
    id: "rm-studio-explorer",
    title: {
      en: "Interactive School Studio & Free Utilities Suite",
      hi: "इंटरएक्टिव स्कूल स्टूडियो और निःशुल्क उपकरण",
    },
    slug: "interactive-school-studio",
    publicDescription: {
      en: "Zero-registration school identity customization, live responsive templates, and deterministic readiness/fee calculators.",
      hi: "बिना पंजीकरण के विद्यालय ब्रांडिंग, वेबसाइट पूर्वावलोकन व निःशुल्क कैलकुलेटर।",
    },
    productCategory: "Website Studio",
    status: "RELEASED",
    targetWindowLabel: "Completed Dec 2026",
    relatedReleaseHref: "/changelog/personalized-school-studio-demo-and-free-tools",
    relatedDocsHref: "/studio",
    publicVisible: true,
    approvalStatus: "APPROVED",
    updatedAt: "2026-12-15",
  },
  {
    id: "rm-docs-academy",
    title: {
      en: "Product Documentation Archive & Learning Academy Scripts",
      hi: "उत्पाद दस्तावेज़ीकरण व वीडियो अकादमी",
    },
    slug: "documentation-and-academy",
    publicDescription: {
      en: "Structured role-based reference library alongside tutorial walkthrough sequences and printable implementation checklists.",
      hi: "भूमिका-आधारित प्रलेखन और कार्यान्वयन चेकलिस्ट।",
    },
    productCategory: "Learning & Docs",
    status: "RELEASED",
    targetWindowLabel: "Completed Dec 2026",
    relatedDocsHref: "/docs",
    publicVisible: true,
    approvalStatus: "APPROVED",
    updatedAt: "2026-12-15",
  },
  {
    id: "rm-android-signing-host",
    title: {
      en: "Dedicated Android APK Build Signing Host Commissioning",
      hi: "समर्पित एंड्रॉइड APK हस्ताक्षर होस्ट कमीशनिंग",
    },
    slug: "android-signing-host",
    publicDescription: {
      en: "Provision isolated Linux build runner and protected school keystore lifecycle for producing signed school-specific APK binaries.",
      hi: "हस्ताक्षरित एंड्रॉइड APK निर्माण के लिए समर्पित सर्वर की स्थापना।",
    },
    productCategory: "Mobile Apps",
    status: "PREVIEW",
    targetWindowLabel: "Subject to Ops Commissioning",
    relatedReleaseHref: "/changelog/white-label-mobile-branding-and-pwa-preview",
    relatedDocsHref: "/products/mobile-apps",
    publicVisible: true,
    approvalStatus: "APPROVED",
    updatedAt: "2026-12-15",
  },
  {
    id: "rm-iphone-physical-qa",
    title: {
      en: "Physical iPhone Safari PWA Session & Notification QA",
      hi: "भौतिक आईफोन सफारी PWA सत्यापन",
    },
    slug: "iphone-pwa-device-qa",
    publicDescription: {
      en: "End-to-end physical iOS Safari Add-to-Home-Screen authentication retention and cookie boundary verification on production TLS domains.",
      hi: "वास्तविक आईफोन डिवाइस पर सफारी PWA प्रमाणीकरण परीक्षण।",
    },
    productCategory: "Mobile Apps",
    status: "IN_DEVELOPMENT",
    targetWindowLabel: "Target Q1 (Uncommitted)",
    relatedDocsHref: "/docs/mobile-experiences/iphone-pwa-overview",
    publicVisible: true,
    approvalStatus: "APPROVED",
    updatedAt: "2026-12-15",
  },
  {
    id: "rm-external-uptime-probe",
    title: {
      en: "Independent External Ping Collector & Uptime History Retention",
      hi: "स्वतंत्र बाहरी अपटाइम मॉनिटरिंग संग्राहक",
    },
    slug: "independent-external-monitoring",
    publicDescription: {
      en: "Connect an independent off-VPS synthetic health runner writing verified interval observations into ServiceHealthSnapshot.",
      hi: "सार्वजनिक स्थिति पृष्ठ के लिए स्वतंत्र अपटाइम मॉनिटरिंग।",
    },
    productCategory: "Trust & Platform",
    status: "PLANNED",
    targetWindowLabel: "Pending VPS Provisioning",
    relatedDocsHref: "/status",
    publicVisible: true,
    approvalStatus: "APPROVED",
    updatedAt: "2026-12-15",
  },
  {
    id: "rm-demo-db-sandbox",
    title: {
      en: "Dedicated Resettable Multi-Visitor PostgreSQL Demo Schema",
      hi: "पृथक रीसेट-योग्य PostgreSQL डेमो डेटाबेस",
    },
    slug: "isolated-postgresql-demo",
    publicDescription: {
      en: "Migrate browser-session sandbox interactions onto a physically isolated non-superuser PostgreSQL demo host when `DEMO_DATABASE_URL` is configured.",
      hi: "गैर-सुपरयूज़र अलग डेमो डेटाबेस वातावरण।",
    },
    productCategory: "School ERP",
    status: "PLANNED",
    targetWindowLabel: "Pending Infrastructure",
    relatedDocsHref: "/demo/school",
    publicVisible: true,
    approvalStatus: "APPROVED",
    updatedAt: "2026-12-15",
  },
  {
    id: "rm-multilingual-pdfs",
    title: {
      en: "Bilingual Report Card & Tuition Receipt Templates",
      hi: "द्विभाषी प्रगति पत्र व शुल्क रसीद टेम्पलेट",
    },
    slug: "bilingual-pdfs",
    publicDescription: {
      en: "Evaluate Devanagari OpenType font embedding inside PDFKit student transcript and fee voucher generators without bloating bundle sizes.",
      hi: "देवनागरी फ़ॉन्ट के साथ द्विभाषी रिपोर्ट कार्ड PDF निर्माण।",
    },
    productCategory: "School ERP",
    status: "EXPLORING",
    relatedDocsHref: "/products/examinations",
    publicVisible: true,
    approvalStatus: "APPROVED",
    updatedAt: "2026-12-15",
  },
  {
    id: "rm-draft-private",
    title: {
      en: "Internal Undisclosed Engineering Refactor",
      hi: "आंतरिक ड्राफ्ट कार्य",
    },
    slug: "internal-draft-hidden",
    publicDescription: {
      en: "Must never appear publicly.",
      hi: "गुप्त कार्य।",
    },
    productCategory: "Trust & Platform",
    status: "EXPLORING",
    publicVisible: false,
    approvalStatus: "DRAFT",
    updatedAt: "2026-12-15",
  },
] as const;

export function listApprovedPublicRoadmapItems(): RoadmapItem[] {
  return PUBLIC_ROADMAP_ITEMS.filter(
    (item) => item.publicVisible && item.approvalStatus === "APPROVED",
  );
}
