import type { LocalizedText } from "@/features/marketing/localization";

export interface CompanyVerifiedField {
  key: string;
  label: LocalizedText;
  value: string;
  status: "VERIFIED_PUBLIC" | "PENDING_APPROVAL";
}

export const verifiedCompanyRegistry = {
  parentBrandName: "ArclivoLabs",
  productName: "Arclivo School Cloud",
  creativeConcept: "The Connected Campus",
  studioProductName: "Arclivo School Studio",
  officialPublicEntryRoute: "/",
  officialContactRoute: "/contact",
  verifiedSummary: {
    en: "Arclivo School Cloud is developed under ArclivoLabs as a multi-tenant school operating platform combining institutional ERP workflows, website publishing, and role-scoped portals.",
    hi: "आर्कलिवो स्कूल क्लाउड, ArclivoLabs के अंतर्गत एक मल्टी-टेनेंट विद्यालय संचालन प्रणाली है जो प्रशासन, वेबसाइट प्रकाशन और अभिभावक-शिक्षक पोर्टल को एक साथ जोड़ती है।",
  },
  verifiedFields: [
    {
      key: "organization",
      label: { en: "Product & Brand Stewardship", hi: "ब्रांड एवं उत्पाद नाम" },
      value: "ArclivoLabs · Arclivo School Cloud (The Connected Campus)",
      status: "VERIFIED_PUBLIC",
    },
    {
      key: "package-scope",
      label: { en: "Android Application Namespace", hi: "एंड्रॉइड पैकेज नामस्थान" },
      value: "com.arclivolabs.school.<school_code> (Architecture Preview)",
      status: "VERIFIED_PUBLIC",
    },
    {
      key: "inquiry-channel",
      label: { en: "Verified Institutional Routing", hi: "संपर्क माध्यम" },
      value: "Public Inquiry Intake via /contact (Private Email Pending Domain Commissioning)",
      status: "VERIFIED_PUBLIC",
    },
    {
      key: "legal-entity-fields",
      label: { en: "Registration CIN, Office Address & Leadership Bio", hi: "पंजीकरण, कार्यालय पता एवं नेतृत्व विवरण" },
      value: "Omitted intentionally — pending business sign-off prior to commercial launch.",
      status: "PENDING_APPROVAL",
    },
    {
      key: "team-headcount",
      label: { en: "Founding Date, Team Size & External Customer Logos", hi: "स्थापना तिथि एवं ग्राहक सूची" },
      value: "Not published unless supported by signed business and customer authorizations.",
      status: "PENDING_APPROVAL",
    },
  ] as readonly CompanyVerifiedField[],
} as const;
