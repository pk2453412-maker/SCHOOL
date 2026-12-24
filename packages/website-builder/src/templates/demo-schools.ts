import { releaseSnapshotSchema, type ReleaseSnapshot } from "../schemas/page.schema";
import type { WebsiteTemplateKey } from "../types";
import { buildTemplatePagesForWebsite, getWebsiteTemplate } from "./template-definitions";

export interface DemoSchoolFixtureConfig {
  schoolId: string;
  websiteId: string;
  releaseId: string;
  schoolCode: string;
  slug: string;
  name: string;
  hostname: string;
  reservedTestHostname: string;
  tagline: string;
  templateKey: WebsiteTemplateKey;
  email: string;
  phone: string;
  address: string;
  officeHours: string;
  isDemoFixture: true;
}

export const demoSchoolConfigs: readonly DemoSchoolFixtureConfig[] = [
  {
    schoolId: "11111111-1111-4111-8111-111111111101",
    websiteId: "22222222-2222-4222-8222-222222222201",
    releaseId: "33333333-3333-4333-8333-333333333301",
    schoolCode: "DEMO-SUNRISE",
    slug: "sunrise-public-school",
    name: "Sunrise Public School",
    hostname: "sunrise.example.com",
    reservedTestHostname: "sunrise.arclivo.test",
    tagline: "Inspiring Modern Academic Excellence",
    templateKey: "modern-premium",
    email: "admissions@sunrise.example.com",
    phone: "+1-555-0101",
    address: "100 Sunrise Parkway, Sampleton",
    officeHours: "Mon – Fri, 8:30 AM – 4:00 PM",
    isDemoFixture: true,
  },
  {
    schoolId: "11111111-1111-4111-8111-111111111102",
    websiteId: "22222222-2222-4222-8222-222222222202",
    releaseId: "33333333-3333-4333-8333-333333333302",
    schoolCode: "DEMO-LITTLESTARS",
    slug: "little-stars-kindergarten",
    name: "Little Stars Kindergarten",
    hostname: "little-stars.example.com",
    reservedTestHostname: "little-stars.arclivo.test",
    tagline: "Joyful Early Childhood Discovery",
    templateKey: "creative-kindergarten",
    email: "hello@little-stars.example.com",
    phone: "+1-555-0102",
    address: "24 Meadow Lane, Sampleton",
    officeHours: "Mon – Fri, 8:00 AM – 2:30 PM",
    isDemoFixture: true,
  },
  {
    schoolId: "11111111-1111-4111-8111-111111111103",
    websiteId: "22222222-2222-4222-8222-222222222203",
    releaseId: "33333333-3333-4333-8333-333333333303",
    schoolCode: "DEMO-NATIONAL",
    slug: "national-academy",
    name: "National Academy",
    hostname: "national-academy.example.com",
    reservedTestHostname: "national-academy.arclivo.test",
    tagline: "Tradition, Discipline & Scholarship",
    templateKey: "classic-academic",
    email: "office@national-academy.example.com",
    phone: "+1-555-0103",
    address: "12 Heritage Square, Exampleville",
    officeHours: "Mon – Sat, 8:00 AM – 3:30 PM",
    isDemoFixture: true,
  },
  {
    schoolId: "11111111-1111-4111-8111-111111111104",
    websiteId: "22222222-2222-4222-8222-222222222204",
    releaseId: "33333333-3333-4333-8333-333333333304",
    schoolCode: "DEMO-GREENVALLEY",
    slug: "green-valley-school",
    name: "Green Valley School",
    hostname: "green-valley.example.com",
    reservedTestHostname: "green-valley.arclivo.test",
    tagline: "Calm Inquiry & Green Campus Learning",
    templateKey: "modern-minimal",
    email: "admissions@green-valley.example.com",
    phone: "+1-555-0104",
    address: "88 Cedar Grove Road, Exampleville",
    officeHours: "Mon – Fri, 8:30 AM – 3:30 PM",
    isDemoFixture: true,
  },
  {
    schoolId: "11111111-1111-4111-8111-111111111105",
    websiteId: "22222222-2222-4222-8222-222222222205",
    releaseId: "33333333-3333-4333-8333-333333333305",
    schoolCode: "DEMO-OAKRIDGE-STEM",
    slug: "oakridge-stem-academy",
    name: "Oakridge STEM Academy",
    hostname: "oakridge-stem.example.com",
    reservedTestHostname: "oakridge-stem.arclivo.test",
    tagline: "Science, Computing & Analytical Research",
    templateKey: "science-technology",
    email: "admissions@oakridge-stem.example.com",
    phone: "+1-555-0105",
    address: "420 Innovation Parkway, Exampleville",
    officeHours: "Mon – Fri, 8:00 AM – 4:00 PM",
    isDemoFixture: true,
  },
  {
    schoolId: "11111111-1111-4111-8111-111111111106",
    websiteId: "22222222-2222-4222-8222-222222222206",
    releaseId: "33333333-3333-4333-8333-333333333306",
    schoolCode: "DEMO-HILLCREST-BOARDING",
    slug: "hillcrest-boarding-school",
    name: "Hillcrest Residential Academy",
    hostname: "hillcrest-boarding.example.com",
    reservedTestHostname: "hillcrest-boarding.arclivo.test",
    tagline: "Structured Residential Study & Character",
    templateKey: "residential-boarding",
    email: "office@hillcrest-boarding.example.com",
    phone: "+1-555-0106",
    address: "15 Pine Ridge Campus, Highland",
    officeHours: "Mon – Sat, 8:00 AM – 5:00 PM",
    isDemoFixture: true,
  },
  {
    schoolId: "11111111-1111-4111-8111-111111111107",
    websiteId: "22222222-2222-4222-8222-222222222207",
    releaseId: "33333333-3333-4333-8333-333333333307",
    schoolCode: "DEMO-METRO-GROUP",
    slug: "metro-education-group",
    name: "Metro Schools Group",
    hostname: "metro-group.example.com",
    reservedTestHostname: "metro-group.arclivo.test",
    tagline: "Unified Learning Across Community Campuses",
    templateKey: "multi-branch-group",
    email: "info@metro-group.example.com",
    phone: "+1-555-0107",
    address: "90 Central Avenue, Metro District",
    officeHours: "Mon – Fri, 8:30 AM – 4:30 PM",
    isDemoFixture: true,
  },
  {
    schoolId: "11111111-1111-4111-8111-111111111108",
    websiteId: "22222222-2222-4222-8222-222222222208",
    releaseId: "33333333-3333-4333-8333-333333333308",
    schoolCode: "SPS-DEMO-001",
    slug: "sunrise-demo",
    name: "Sunrise Public School",
    hostname: "sunrise-demo.example.com",
    reservedTestHostname: "sunrise-demo.arclivo.test",
    tagline: "Inspiring Modern Academic Excellence",
    templateKey: "modern-premium",
    email: "office@sunrise-demo.example.com",
    phone: "+1-555-0108",
    address: "14 Institutional Campus, Sampleton",
    officeHours: "Mon – Fri, 8:30 AM – 4:00 PM",
    isDemoFixture: true,
  },
];

function deterministicPageId(schoolSlug: string, pageSlug: string): string {
  let h1 = 0x9e3779b9;
  let h2 = 0x85ebca6b;
  const input = `${schoolSlug}:${pageSlug || "home"}`;
  for (let i = 0; i < input.length; i += 1) {
    h1 = Math.imul(h1 ^ input.charCodeAt(i), 2654435761);
    h2 = Math.imul(h2 ^ input.charCodeAt(i), 2246822519);
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  return `${hex(h1)}-${hex(h2).slice(0, 4)}-4${hex(h2).slice(5, 8)}-8${hex(h1).slice(1, 4)}-${hex(h1 ^ h2)}${hex(h2).slice(0, 4)}`;
}

export function buildDemoSchoolSnapshot(slug: string): {
  config: DemoSchoolFixtureConfig;
  snapshot: ReleaseSnapshot;
} {
  const config = demoSchoolConfigs.find((item) => item.slug === slug) ?? demoSchoolConfigs[0]!;
  const template = getWebsiteTemplate(config.templateKey)!;
  const pages = buildTemplatePagesForWebsite(config.templateKey, config.name, { includeIllustrativeContent: true });

  return {
    config,
    snapshot: releaseSnapshotSchema.parse({
      schemaVersion: 1,
      website: {
        id: config.websiteId,
        name: config.name,
        defaultLocale: "en",
        templateKey: template.key,
        templateVersion: template.version,
      },
      school: {
        schoolName: config.name,
        tagline: config.tagline,
        email: config.email,
        phone: config.phone,
        address: config.address,
        officeHours: config.officeHours,
        portalLoginHref: "/login",
      },
      theme: template.theme,
      header: {
        variant: template.headerVariant,
        config: {
          ...template.headerConfig,
          topBarPhone: config.phone,
          topBarEmail: config.email,
          topBarHours: config.officeHours,
        },
      },
      footer: {
        variant: template.footerVariant,
        config: {
          ...template.footerConfig,
          address: config.address,
          phone: config.phone,
          email: config.email,
          officeHours: config.officeHours,
          copyrightText: `© ${new Date().getFullYear()} ${config.name} (Demonstration Fixture).`,
        },
      },
      navigation: template.navigation,
      pages: pages.map((page) => ({
        id: deterministicPageId(config.slug, page.slug),
        slug: page.slug,
        title: page.title,
        kind: page.kind,
        pageType: page.pageType,
        layout: page.layout,
        content: {
          version: 1,
          sections: page.sections,
        },
        seoTitle: `${page.seoTitleSuffix} | ${config.name}`,
        seoDescription: `${config.name} — ${page.seoDescription}`,
        seoImageAssetId: null,
      })),
    }),
  };
}
