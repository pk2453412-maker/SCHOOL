import type { Metadata } from "next";

export const marketingHomeMetadata: Metadata = {
  title: "Arclivo School Cloud — The Connected Campus Platform",
  description:
    "One connected digital ecosystem bringing together multi-tenant School ERP, admissions, fees and accounting, examinations, learning management, school websites, and school-branded mobile experiences.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Arclivo School Cloud — The Connected Campus",
    description:
      "Centralized enterprise school ERP, role-scoped portals, customizable school websites, and branded school mobile experiences on one isolated multi-tenant foundation.",
    type: "website",
    siteName: "Arclivo School Cloud",
    images: [{ url: "/marketing/og/arclivo-connected-campus.png", width: 1200, height: 630, alt: "The Connected Campus, Arclivo School Cloud" }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/marketing/og/arclivo-connected-campus.png"],
    title: "Arclivo School Cloud — The Connected Campus",
    description:
      "One digital ecosystem bringing a school's people, operations, learning, and public identity together.",
  },
};

export function buildMarketingStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "ArclivoLabs",
        brand: {
          "@type": "Brand",
          name: "Arclivo School Cloud",
        },
        url: process.env.APP_URL || undefined,
        description:
          "Education software engineering company building Arclivo School Cloud for multi-tenant school ERP operations, learning management, institutional websites, and mobile access.",
      },
      {
        "@type": "WebSite",
        name: "Arclivo School Cloud",
        url: process.env.APP_URL || undefined,
      },
      {
        "@type": "SoftwareApplication",
        name: "Arclivo School Cloud",
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web browser",
        description:
          "Multi-tenant school ERP covering admissions, academics, attendance, fees, double-entry accounting, payroll, examinations, LMS, and school website publishing.",
      },
    ],
  };
}
