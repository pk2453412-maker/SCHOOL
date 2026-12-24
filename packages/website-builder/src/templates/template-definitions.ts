import type { WebsiteThemeInput } from "../schemas/theme.schema";
import { baseTemplateVariations, expandedWebsiteTemplates } from "./expanded-templates";
import { buildTemplateThumbnailDataUri } from "./template-helpers";
import type {
  FooterVariant,
  HeaderVariant,
  PageLayoutKey,
  WebsiteFooterConfig,
  WebsiteHeaderConfig,
  WebsiteNavigationItem,
  WebsitePageKind,
  WebsitePageType,
  WebsiteSectionConfig,
  WebsiteTemplateKey,
} from "../types";

export interface WebsiteTemplatePageBlueprint {
  slug: string;
  title: string;
  kind: WebsitePageKind;
  pageType: WebsitePageType;
  layout: PageLayoutKey;
  seoTitleSuffix: string;
  seoDescription: string;
  sections: WebsiteSectionConfig[];
}

export interface WebsiteTemplateDefinition {
  key: WebsiteTemplateKey;
  version: number;
  name: string;
  description: string;
  category: import("../types").WebsiteTemplateCategory;
  available: boolean;
  isPremium?: boolean;
  entitlementTier?: "standard" | "premium";
  thumbnailDataUri?: string;
  variations?: readonly import("../types").WebsiteTemplateVariation[];
  previewSummary: string;
  theme: WebsiteThemeInput;
  headerVariant: HeaderVariant;
  headerConfig: WebsiteHeaderConfig;
  footerVariant: FooterVariant;
  footerConfig: WebsiteFooterConfig;
  navigation: WebsiteNavigationItem[];
  pages: WebsiteTemplatePageBlueprint[];
}

function deterministicUuid(seed: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < seed.length; i += 1) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  const a = hex(h1);
  const b = hex(h2);
  const c = hex(h1 ^ h2);
  const d = hex(Math.imul(h1, 31) ^ h2);
  return `${a}-${b.slice(0, 4)}-4${b.slice(5, 8)}-8${c.slice(1, 4)}-${c.slice(4, 8)}${d}`;
}

function makeSection(
  templateKey: string,
  pageSlug: string,
  index: number,
  component: string,
  props: Record<string, unknown>,
  style?: WebsiteSectionConfig["style"],
): WebsiteSectionConfig {
  return {
    id: deterministicUuid(`${templateKey}:${pageSlug}:${index}:${component}`),
    componentId: component,
    component,
    version: 1,
    enabled: true,
    order: index,
    config: props,
    props,
    ...(style ? { style } : {}),
  };
}

function buildStandardSubpages(
  templateKey: WebsiteTemplateKey,
  copy: {
    aboutHeading: string;
    aboutBody: string;
    principalName: string;
    principalQuote: string;
    academicsLead: string;
    admissionsLead: string;
    facilitiesLead: string;
  },
): WebsiteTemplatePageBlueprint[] {
  return [
    {
      slug: "about",
      title: "About",
      kind: "STANDARD",
      pageType: "about",
      layout: "editorial",
      seoTitleSuffix: "About Us",
      seoDescription: "Learn about our school heritage, mission, leadership, and values.",
      sections: [
        makeSection(templateKey, "about", 0, "about", {
          eyebrow: "Our Identity",
          heading: copy.aboutHeading,
          body: copy.aboutBody,
          highlights: [
            "Dedicated, experienced educators",
            "Structured academic and co-curricular mentorship",
            "Transparent family-school partnership",
          ],
        }),
        makeSection(templateKey, "about", 1, "principal-message", {
          heading: "From the Principal's Desk",
          name: copy.principalName,
          roleTitle: "Principal",
          quote: copy.principalQuote,
          body: "We strive every day to maintain an encouraging, disciplined, and intellectually vibrant campus.",
        }, { background: "surface" }),
        makeSection(templateKey, "about", 2, "mission-vision", {
          heading: "Mission & Vision",
          mission: "Empower students with strong foundational knowledge, curiosity, and ethical judgment.",
          vision: "Prepare thoughtful, confident citizens ready to contribute meaningfully to society.",
          values: ["Excellence", "Integrity", "Curiosity", "Care"],
        }),
      ],
    },
    {
      slug: "academics",
      title: "Academics",
      kind: "STANDARD",
      pageType: "academics",
      layout: "grid",
      seoTitleSuffix: "Academics",
      seoDescription: "Explore academic programs, wings, and dedicated faculty.",
      sections: [
        makeSection(templateKey, "academics", 0, "academic-programs", {
          heading: "Academic Pathways",
          description: copy.academicsLead,
          columns: 3,
          items: [
            { title: "Pre-Primary & Foundational", badge: "Early Years", description: "Language, numeracy, storytelling, and joyful discovery." },
            { title: "Primary & Middle School", badge: "Grades 1 – 8", description: "Structured literacy, mathematics, sciences, social inquiry, and arts." },
            { title: "Senior Secondary", badge: "Grades 9 – 12", description: "Subject depth, analytical projects, and board readiness." },
          ],
        }),
        makeSection(templateKey, "academics", 1, "teacher-highlights", {
          heading: "Faculty Leadership",
          description: "Subject specialists and student mentors across every department.",
          columns: 3,
          items: [
            { title: "Sciences & Mathematics", subtitle: "STEM Department", description: "Laboratory inquiry and quantitative reasoning." },
            { title: "Languages & Humanities", subtitle: "Literature & Social Studies", description: "Critical reading, writing, and historical analysis." },
            { title: "Visual & Performing Arts", subtitle: "Creative Studio", description: "Fine arts, music, and stage expression." },
          ],
        }, { background: "surface" }),
        makeSection(templateKey, "academics", 2, "achievements", {
          heading: "Academic Distinction",
          columns: 3,
          items: [
            { title: "100% Annual Progression", badge: "Board Results", icon: "award", description: "Consistent student mastery across core subjects." },
            { title: "Science & Coding Showcase", badge: "Innovation", icon: "trophy", description: "Annual student-led research exhibitions." },
            { title: "Reading & Debate Honors", badge: "Languages", icon: "book", description: "Inter-school communication and literary awards." },
          ],
        }),
      ],
    },
    {
      slug: "admissions",
      title: "Admissions",
      kind: "STANDARD",
      pageType: "admissions",
      layout: "sidebar",
      seoTitleSuffix: "Admissions",
      seoDescription: "Admissions timeline, eligibility guidance, and frequently asked questions.",
      sections: [
        makeSection(templateKey, "admissions", 0, "admission-cta", {
          eyebrow: "Admissions Guidance",
          heading: "Admissions Information & Campus Visits",
          body: copy.admissionsLead,
          steps: [
            "Review grade-level age guidelines and academic calendar dates",
            "Schedule an official campus tour through the school office",
            "Bring prior academic records during in-person admissions review",
          ],
          label: "Contact Admissions Office",
          href: "/contact",
        }),
        makeSection(templateKey, "admissions", 1, "why-choose-us", {
          heading: "Why Families Partner With Us",
          columns: 3,
          items: [
            { title: "Individual Attention", icon: "users", description: "Thoughtful class sizes and supportive advising." },
            { title: "Safe Campus Protocols", icon: "shield", description: "Supervised arrival, dispersal, and student wellbeing standards." },
            { title: "Balanced Curriculum", icon: "graduation", description: "Strong academics paired with arts and athletics." },
          ],
        }),
        makeSection(templateKey, "admissions", 2, "faq", {
          heading: "Admissions Frequently Asked Questions",
          items: [
            { question: "When does the admissions window open?", answer: "Admissions inquiries are welcomed prior to each academic session; contact the office for exact cohort dates." },
            { question: "Can parents visit the campus before enrolling?", answer: "Yes, guided campus tours are scheduled by appointment during school hours." },
            { question: "Which documents are needed for verification?", answer: "Birth certificate, previous school transfer/progress records, and standard guardian identification." },
          ],
        }, { background: "surface" }),
      ],
    },
    {
      slug: "facilities",
      title: "Facilities",
      kind: "STANDARD",
      pageType: "facilities",
      layout: "grid",
      seoTitleSuffix: "Facilities",
      seoDescription: "Campus laboratories, library, classrooms, and student spaces.",
      sections: [
        makeSection(templateKey, "facilities", 0, "facilities-grid", {
          heading: "Campus Facilities",
          description: copy.facilitiesLead,
          columns: 3,
          items: [
            { title: "Science & Computer Labs", icon: "microscope", description: "Equipped workspaces for hands-on experimentation and digital literacy." },
            { title: "School Library", icon: "library", description: "Curated print books, reference desks, and quiet study tables." },
            { title: "Creative & Sports Spaces", icon: "trophy", description: "Art rooms, music spaces, and outdoor athletic fields." },
          ],
        }),
        makeSection(templateKey, "facilities", 1, "campus-highlights", {
          heading: "Learning Environments",
          columns: 3,
          items: [
            { title: "Smart Classrooms", subtitle: "Interactive Instruction", description: "Bright, well-ventilated spaces designed for collaborative learning." },
            { title: "Outdoor Play & Athletics", subtitle: "Physical Education", description: "Dedicated courts and track areas with trained coaches." },
            { title: "Infirmary & Safety Desk", subtitle: "Student Wellbeing", description: "First-aid readiness and visitor verification protocols." },
          ],
        }, { background: "surface" }),
      ],
    },
    {
      slug: "gallery",
      title: "Gallery",
      kind: "STANDARD",
      pageType: "gallery",
      layout: "standard",
      seoTitleSuffix: "Gallery",
      seoDescription: "Approved school campus and student event photographs.",
      sections: [
        makeSection(templateKey, "gallery", 0, "gallery-grid", {
          heading: "Campus Photo Gallery",
          description: "Approved snapshots from academic exhibitions, cultural celebrations, and campus life.",
          columns: 3,
          items: [
            { title: "Main Academic Courtyard", caption: "Morning assembly and gardens" },
            { title: "Science Exploration Lab", caption: "Guided practical sessions" },
            { title: "Reading & Research Library", caption: "Quiet study spaces" },
          ],
        }),
        makeSection(templateKey, "gallery", 1, "gallery-masonry", {
          heading: "Annual Moments",
          description: "Highlights across arts, athletics, and community gatherings.",
          items: [
            { title: "Annual Science Fair", caption: "Student-built models and demonstrations" },
            { title: "Cultural Showcase", caption: "Music, theatre, and visual arts" },
            { title: "Sports Meet", caption: "Teamwork on the school track" },
          ],
        }, { background: "surface" }),
      ],
    },
    {
      slug: "contact",
      title: "Contact",
      kind: "STANDARD",
      pageType: "contact",
      layout: "standard",
      seoTitleSuffix: "Contact",
      seoDescription: "Campus address, official phone, email, and office hours.",
      sections: [
        makeSection(templateKey, "contact", 0, "contact", {
          heading: "Campus Contact Information",
          description: "Reach our school administration office during regular hours.",
          mapNote: "Campus visits are welcomed by prior appointment at the main reception gate.",
        }),
        makeSection(templateKey, "contact", 1, "rich-text", {
          heading: "Visiting Guidelines",
          body: "## Campus Reception\nPlease carry a valid photo ID when visiting the main campus office.\n- **Office Days:** Monday to Friday\n- **Admissions Desk:** Inquiries answered during working hours",
        }, { background: "surface" }),
      ],
    },
  ];
}

const defaultNavigation: WebsiteNavigationItem[] = [
  { label: "Home", href: "/", kind: "internal", order: 0 },
  {
    label: "About",
    href: "/about",
    kind: "internal",
    order: 1,
    children: [
      { label: "About School", href: "/about", kind: "internal", order: 0 },
      { label: "Facilities", href: "/facilities", kind: "internal", order: 1 },
    ],
  },
  { label: "Academics", href: "/academics", kind: "internal", order: 2 },
  { label: "Admissions", href: "/admissions", kind: "internal", order: 3 },
  { label: "Gallery", href: "/gallery", kind: "internal", order: 4 },
  { label: "Contact", href: "/contact", kind: "internal", order: 5 },
];

export const websiteTemplateRegistry: readonly WebsiteTemplateDefinition[] = [
  {
    key: "modern-premium",
    version: 1,
    name: "Modern Premium",
    description: "Navy and white executive design tailored for private and international schools.",
    category: "premium",
    available: true,
    isPremium: true,
    entitlementTier: "premium",
    thumbnailDataUri: buildTemplateThumbnailDataUri("modern-premium", "#172554", "#D4A72C"),
    variations: baseTemplateVariations["modern-premium"],
    previewSummary: "Navy & white palette · Modern sticky header · Split & full-width showcase",
    theme: {
      schemaVersion: 1,
      colors: {
        primary: "#172554",
        secondary: "#FFFFFF",
        accent: "#D4A72C",
        background: "#FFFFFF",
        surface: "#F8FAFC",
        heading: "#101828",
        text: "#334155",
        muted: "#64748B",
        border: "#CBD5E1",
        headerBg: "#FFFFFF",
        headerText: "#101828",
        footerBg: "#0F172A",
        footerText: "#F8FAFC",
      },
      fonts: { headingFont: "geist", bodyFont: "inter", scale: "standard", headingWeight: "bold" },
      layout: { maxWidth: "wide", sectionSpacing: "comfortable", containerPadding: "standard", borderRadius: "medium" },
      appearance: { buttonStyle: "solid", cardStyle: "bordered", shadow: "subtle", backgroundPreset: "band", animation: "fade-up" },
    },
    headerVariant: "modern",
    headerConfig: {
      variant: "modern",
      sticky: true,
      showLogo: true,
      showSchoolName: true,
      showLoginLink: true,
      loginLabel: "Portal Login",
      callToAction: { label: "Admissions", href: "/admissions" },
    },
    footerVariant: "modern",
    footerConfig: {
      variant: "modern",
      description: "Preparing thoughtful learners through strong academics, modern labs, and caring mentorship.",
      showAddress: true,
      showContactDetails: true,
      showPlatformBranding: true,
    },
    navigation: defaultNavigation,
    pages: [
      {
        slug: "",
        title: "Home",
        kind: "HOME",
        pageType: "home",
        layout: "hero-first",
        seoTitleSuffix: "Home",
        seoDescription: "Modern academic excellence, campus facilities, and admissions information.",
        sections: [
          makeSection("modern-premium", "", 0, "hero.split-image", {
            eyebrow: "Admissions Open",
            heading: "Academic Excellence Built for Tomorrow's Leaders",
            description: "A structured, student-centered learning community combining rigorous academics, STEM laboratories, and holistic mentorship.",
            highlights: ["Small class sizes & individualized advising", "Modern science, robotics & library spaces", "Transparent parent communication"],
            primaryLabel: "Explore Admissions",
            primaryHref: "/admissions",
            secondaryLabel: "About Our School",
            secondaryHref: "/about",
          }),
          makeSection("modern-premium", "", 1, "statistics", {
            heading: "School at a Glance",
            items: [
              { value: "18:1", label: "Student-Faculty Ratio", detail: "Personalized academic mentorship" },
              { value: "100%", label: "University & Board Readiness", detail: "Dedicated academic guidance" },
              { value: "30+", label: "Clubs & Labs", detail: "Robotics, debate, arts, and athletics" },
              { value: "K–12", label: "Integrated Pathways", detail: "Foundational to Senior Secondary" },
            ],
          }, { background: "surface" }),
          makeSection("modern-premium", "", 2, "facilities-grid", {
            heading: "Designed for Deep Learning",
            description: "Safe, purposeful facilities across sciences, technology, reading, and athletics.",
            columns: 3,
            items: [
              { title: "STEM & Robotics Labs", icon: "microscope", description: "Dedicated labs for experimental science and applied computing." },
              { title: "Research Library", icon: "library", description: "Print and curated reference collections with quiet study zones." },
              { title: "Sports & Performing Arts", icon: "trophy", description: "Balanced daily movement, teamwork, and creative expression." },
            ],
          }),
          makeSection("modern-premium", "", 3, "testimonials", {
            heading: "Trusted by Families",
            items: [
              { quote: "The clarity of instruction and respectful campus culture helped our child thrive academically and socially.", author: "Parent Review", role: "Grade 8 Family" },
              { quote: "Educators take the time to understand every learner and communicate progress thoughtfully.", author: "Parent Review", role: "Primary Wing Family" },
            ],
          }, { background: "surface" }),
          makeSection("modern-premium", "", 4, "admission-cta", {
            eyebrow: "Admissions",
            heading: "Begin Your School Visit",
            body: "Review grade eligibility, academic calendar milestones, and schedule an official campus tour.",
            label: "View Admissions Info",
            href: "/admissions",
          }),
        ],
      },
      ...buildStandardSubpages("modern-premium", {
        aboutHeading: "Excellence With Character and Purpose",
        aboutBody: "Our school pairs high academic standards with attentive pastoral care, empowering students to think critically and lead responsibly.",
        principalName: "Dr. Meera Nair",
        principalQuote: "Education succeeds when rigorous thinking meets genuine care for every young person.",
        academicsLead: "Coherent progression from early literacy and numeracy through advanced senior secondary scholarship.",
        admissionsLead: "We welcome families seeking a disciplined, warm, and academically ambitious school community.",
        facilitiesLead: "Modern learning spaces engineered for safety, accessibility, and hands-on inquiry.",
      }),
    ],
  },
  {
    key: "creative-kindergarten",
    version: 1,
    name: "Creative Kindergarten",
    description: "Warm pastel colors, rounded corners, and joyful early-learning layouts for pre-primary schools.",
    category: "kindergarten",
    available: true,
    isPremium: false,
    entitlementTier: "standard",
    thumbnailDataUri: buildTemplateThumbnailDataUri("creative-kindergarten", "#6D28D9", "#F59E0B"),
    variations: baseTemplateVariations["creative-kindergarten"],
    previewSummary: "Soft lavender & marigold palette · Minimal playful header · Creative early-years hero",
    theme: {
      schemaVersion: 1,
      colors: {
        primary: "#6D28D9",
        secondary: "#FFFFFF",
        accent: "#F59E0B",
        background: "#FFFDF8",
        surface: "#FDF2F8",
        heading: "#312E81",
        text: "#334155",
        muted: "#64748B",
        border: "#E9D5FF",
        headerBg: "#FFFFFF",
        headerText: "#312E81",
        footerBg: "#312E81",
        footerText: "#FFFFFF",
      },
      fonts: { headingFont: "plus-jakarta", bodyFont: "inter", scale: "standard", headingWeight: "bold" },
      layout: { maxWidth: "wide", sectionSpacing: "comfortable", containerPadding: "standard", borderRadius: "large" },
      appearance: { buttonStyle: "soft", cardStyle: "bordered", shadow: "subtle", backgroundPreset: "band", animation: "fade" },
    },
    headerVariant: "minimal",
    headerConfig: {
      variant: "minimal",
      sticky: false,
      showLogo: true,
      showSchoolName: true,
      showLoginLink: true,
      loginLabel: "Parent Portal",
    },
    footerVariant: "contact",
    footerConfig: {
      variant: "contact",
      description: "A safe, joyful early childhood community nurturing curiosity, play, and confident first steps.",
      showAddress: true,
      showContactDetails: true,
      showOfficeHours: true,
      showPlatformBranding: true,
    },
    navigation: defaultNavigation,
    pages: [
      {
        slug: "",
        title: "Home",
        kind: "HOME",
        pageType: "home",
        layout: "hero-first",
        seoTitleSuffix: "Home",
        seoDescription: "Playful early childhood learning, nurturing classrooms, and pre-primary admissions.",
        sections: [
          makeSection("creative-kindergarten", "", 0, "hero.creative", {
            eyebrow: "Nursery, LKG & UKG",
            heading: "Where Little Curiosity Blooms Into Joyful Learning",
            description: "Warm, safe classrooms built around storytelling, sensory play, early phonics, and caring educators.",
            badges: ["Play-Based Discovery", "Low Child-Teacher Ratio", "Safe Indoor & Outdoor Studios"],
            primaryLabel: "Admissions Overview",
            primaryHref: "/admissions",
            secondaryLabel: "Explore Facilities",
            secondaryHref: "/facilities",
          }),
          makeSection("creative-kindergarten", "", 1, "academic-programs", {
            heading: "Early Years Programs",
            description: "Gentle daily routines designed for ages 2.5 to 6.",
            columns: 3,
            items: [
              { title: "Playgroup & Nursery", badge: "Ages 2.5 – 3.5", description: "Sensory discovery, music, rhythm, and social comfort." },
              { title: "Lower Kindergarten", badge: "Ages 3.5 – 4.5", description: "Phonics foundations, storytelling, counting, and art." },
              { title: "Upper Kindergarten", badge: "Ages 4.5 – 6", description: "Early reading fluency, curiosity labs, and primary readiness." },
            ],
          }, { background: "surface" }),
          makeSection("creative-kindergarten", "", 2, "campus-highlights", {
            heading: "Designed for Young Learners",
            columns: 3,
            items: [
              { title: "Story & Reading Nooks", subtitle: "Literacy", description: "Cozy picture-book corners inviting imagination every morning." },
              { title: "Art & Sensory Corners", subtitle: "Creativity", description: "Child-safe clay, painting, and tactile exploration tables." },
              { title: "Shaded Play Garden", subtitle: "Movement", description: "Soft-surface outdoor play supervised by trained teachers." },
            ],
          }),
          makeSection("creative-kindergarten", "", 3, "admission-cta", {
            eyebrow: "Parent Visits",
            heading: "Come Meet Our Kindergarten Teachers",
            body: "Tour our classrooms, observe a morning activity circle, and learn about age groups.",
            label: "Plan a Visit",
            href: "/contact",
          }),
        ],
      },
      ...buildStandardSubpages("creative-kindergarten", {
        aboutHeading: "Nurturing Happy, Confident Early Learners",
        aboutBody: "Our kindergarten provides a warm, unhurried environment where young children develop language, motor coordination, kindness, and joy.",
        principalName: "Ananya Kulkarni",
        principalQuote: "Every joyful discovery in early childhood builds lifelong confidence.",
        academicsLead: "Play-centered early childhood progression grounded in language, numeracy, and social development.",
        admissionsLead: "Discover warm, child-safe preschool programs and parent orientation sessions.",
        facilitiesLead: "Child-scaled furniture, cushioned play zones, and bright creative corners.",
      }),
    ],
  },
  {
    key: "classic-academic",
    version: 1,
    name: "Classic Academic",
    description: "Traditional maroon, cream, and serif academic presentation with information top bar.",
    category: "academic",
    available: true,
    isPremium: false,
    entitlementTier: "standard",
    thumbnailDataUri: buildTemplateThumbnailDataUri("classic-academic", "#7F1D1D", "#B45309"),
    variations: baseTemplateVariations["classic-academic"],
    previewSummary: "Maroon & cream palette · Academic top-bar header · Classic principal & achievements focus",
    theme: {
      schemaVersion: 1,
      colors: {
        primary: "#7F1D1D",
        secondary: "#FFFFFF",
        accent: "#B45309",
        background: "#FFFEF9",
        surface: "#F7F3E8",
        heading: "#3F2D20",
        text: "#374151",
        muted: "#6B7280",
        border: "#D6D3D1",
        headerBg: "#FFFEF9",
        headerText: "#3F2D20",
        footerBg: "#7F1D1D",
        footerText: "#FFFBEB",
      },
      fonts: { headingFont: "merriweather", bodyFont: "source-sans", scale: "standard", headingWeight: "bold" },
      layout: { maxWidth: "standard", sectionSpacing: "comfortable", containerPadding: "standard", borderRadius: "small" },
      appearance: { buttonStyle: "solid", cardStyle: "bordered", shadow: "none", backgroundPreset: "band", animation: "none" },
    },
    headerVariant: "academic",
    headerConfig: {
      variant: "academic",
      sticky: false,
      showLogo: true,
      showSchoolName: true,
      showLoginLink: true,
      loginLabel: "ERP Portal",
      callToAction: { label: "Admissions", href: "/admissions" },
    },
    footerVariant: "academic",
    footerConfig: {
      variant: "academic",
      description: "Upholding timeless academic discipline, scholarship, and community service.",
      showAddress: true,
      showContactDetails: true,
      showPlatformBranding: true,
    },
    navigation: defaultNavigation,
    pages: [
      {
        slug: "",
        title: "Home",
        kind: "HOME",
        pageType: "home",
        layout: "editorial",
        seoTitleSuffix: "Home",
        seoDescription: "Classical academic heritage, principal leadership, and public disclosures.",
        sections: [
          makeSection("classic-academic", "", 0, "hero.minimal", {
            eyebrow: "Traditional Academic Excellence",
            establishedLabel: "Heritage & Scholarship",
            heading: "Cultivating Disciplined Minds and Steadfast Character",
            description: "Structured board-aligned academics, attentive faculty guidance, and time-honored values.",
            primaryLabel: "Academic Programs",
            primaryHref: "/academics",
            secondaryLabel: "Admissions Guidance",
            secondaryHref: "/admissions",
          }),
          makeSection("classic-academic", "", 1, "principal-message", {
            heading: "Principal's Address",
            name: "Prof. Raghavendra Rao",
            roleTitle: "Principal",
            quote: "True education unites disciplined study with humility and civic purpose.",
            body: "Our institution prioritizes foundational literacy, clear scientific reasoning, and respectful conduct across every grade.",
          }, { background: "surface" }),
          makeSection("classic-academic", "", 2, "announcements", {
            heading: "Official School Notices",
            items: [
              { title: "Annual Academic Calendar Released", dateLabel: "Current Term", category: "Academic Office", summary: "Term dates, examination schedules, and parent-teacher conference windows are published." },
              { title: "Admissions Inquiry Guidelines", dateLabel: "Admissions", category: "Administration", summary: "Review grade eligibility and campus office hours on the Admissions page." },
            ],
          }),
          makeSection("classic-academic", "", 3, "achievements", {
            heading: "Scholastic & Co-Curricular Honors",
            columns: 3,
            items: [
              { title: "Board Examination Merit", badge: "Academics", icon: "award", description: "Strong distinction rates across sciences, commerce, and humanities." },
              { title: "Inter-School Debate Trophy", badge: "Oratory", icon: "book", description: "Senior students recognized for clarity and civic research." },
              { title: "Athletics & NCC Values", badge: "Discipline", icon: "trophy", description: "Regular physical training and team sports participation." },
            ],
          }, { background: "surface" }),
        ],
      },
      ...buildStandardSubpages("classic-academic", {
        aboutHeading: "A Heritage of Scholarship and Integrity",
        aboutBody: "Founded on clear academic expectations and respectful mentorship, our school prepares students thoroughly for higher education.",
        principalName: "Prof. Raghavendra Rao",
        principalQuote: "Disciplined inquiry and moral clarity remain our guiding commitments.",
        academicsLead: "Rigorous subject mastery across foundational, middle, and senior secondary wings.",
        admissionsLead: "Transparent admissions review aligned with published school rules and schedules.",
        facilitiesLead: "Well-stocked libraries, science laboratories, and structured study halls.",
      }),
    ],
  },
  {
    key: "modern-minimal",
    version: 1,
    name: "Modern Minimal",
    description: "Crisp white and forest green restrained academy layout with generous spacing.",
    category: "modern",
    available: true,
    isPremium: false,
    entitlementTier: "standard",
    thumbnailDataUri: buildTemplateThumbnailDataUri("modern-minimal", "#166534", "#15803D"),
    variations: baseTemplateVariations["modern-minimal"],
    previewSummary: "White & forest green palette · Classic clean header · Spacious minimal cards & slider hero",
    theme: {
      schemaVersion: 1,
      colors: {
        primary: "#166534",
        secondary: "#FFFFFF",
        accent: "#15803D",
        background: "#FFFFFF",
        surface: "#F4F7F5",
        heading: "#14532D",
        text: "#334155",
        muted: "#64748B",
        border: "#D1DDD6",
        headerBg: "#FFFFFF",
        headerText: "#14532D",
        footerBg: "#14532D",
        footerText: "#F8FAFC",
      },
      fonts: { headingFont: "geist", bodyFont: "inter", scale: "standard", headingWeight: "semibold" },
      layout: { maxWidth: "wide", sectionSpacing: "large", containerPadding: "wide", borderRadius: "medium" },
      appearance: { buttonStyle: "outline", cardStyle: "plain", shadow: "none", backgroundPreset: "clean", animation: "fade" },
    },
    headerVariant: "classic",
    headerConfig: {
      variant: "classic",
      sticky: true,
      showLogo: true,
      showSchoolName: true,
      showLoginLink: true,
      loginLabel: "Login",
      callToAction: { label: "Admissions", href: "/admissions" },
    },
    footerVariant: "classic",
    footerConfig: {
      variant: "classic",
      description: "Focused, uncluttered education centered on curiosity, sustainability, and deep understanding.",
      showAddress: true,
      showContactDetails: true,
      showPlatformBranding: true,
    },
    navigation: defaultNavigation,
    pages: [
      {
        slug: "",
        title: "Home",
        kind: "HOME",
        pageType: "home",
        layout: "landing",
        seoTitleSuffix: "Home",
        seoDescription: "Minimal modern academy focused on sustainability, science, and calm learning spaces.",
        sections: [
          makeSection("modern-minimal", "", 0, "hero.slider", {
            heading: "Calm, Purposeful Education",
            description: "Spacious green campus learning designed around clarity, curiosity, and real-world inquiry.",
            autoAdvance: false,
            intervalMs: 6000,
            slides: [
              {
                id: "gv-1",
                eyebrow: "Green Campus Academy",
                heading: "Thoughtful Classrooms Built Around Natural Light & Inquiry",
                description: "Hands-on environmental science, strong numeracy, and calm learning studios.",
                primaryLabel: "Explore Academics",
                primaryHref: "/academics",
              },
              {
                id: "gv-2",
                eyebrow: "Admissions Open",
                heading: "A Transparent, Supportive Community for Growing Minds",
                description: "Small cohorts, attentive educators, and balanced daily rhythms.",
                primaryLabel: "Admissions Overview",
                primaryHref: "/admissions",
              },
            ],
          }),
          makeSection("modern-minimal", "", 1, "about", {
            eyebrow: "Philosophy",
            heading: "Less Clutter. Deeper Understanding.",
            body: "We give students unhurried time to read deeply, build experiments, and collaborate thoughtfully without overwhelming noise.",
            highlights: ["Nature-integrated campus design", "Project-based STEM & humanities", "Regular family progress reviews"],
            ctaLabel: "About Our School",
            ctaHref: "/about",
          }, { background: "surface" }),
          makeSection("modern-minimal", "", 2, "events-list", {
            heading: "Upcoming Campus Events",
            items: [
              { title: "Sustainability & Science Open Morning", dateLabel: "First Saturday", category: "Community", summary: "Tour eco-labs and meet faculty advisors.", location: "Main Academic Lawn" },
              { title: "Parent Orientation Session", dateLabel: "Pre-Term", category: "Admissions", summary: "Overview of curriculum structure and daily schedule.", location: "Auditorium" },
            ],
          }),
          makeSection("modern-minimal", "", 3, "contact", {
            heading: "Visit or Contact Us",
            description: "Connect with our campus office for tours and published information.",
          }, { background: "surface" }),
        ],
      },
      ...buildStandardSubpages("modern-minimal", {
        aboutHeading: "Calm Spaces for Serious Curiosity",
        aboutBody: "Our academy brings together clean architecture, outdoor ecology, and dedicated faculty mentorship.",
        principalName: "Dr. Kavita Deshmukh",
        principalQuote: "Clarity of mind flourishes in calm, respectful learning environments.",
        academicsLead: "Focused inquiry across sciences, languages, environmental studies, and mathematics.",
        admissionsLead: "Learn about our admissions calendar and schedule a morning campus walk.",
        facilitiesLead: "Daylit studios, outdoor gardens, science labs, and quiet reading rooms.",
      }),
    ],
  },
  ...expandedWebsiteTemplates,
];

export function getWebsiteTemplate(key: string): WebsiteTemplateDefinition | undefined {
  return websiteTemplateRegistry.find((template) => template.key === key);
}

export function buildTemplatePagesForWebsite(
  templateKey: WebsiteTemplateKey,
  schoolName: string,
  options: { includeIllustrativeContent?: boolean } = {},
): WebsiteTemplatePageBlueprint[] {
  const template = getWebsiteTemplate(templateKey) ?? websiteTemplateRegistry[0]!;
  return template.pages.map((page) => ({
    ...page,
    title: page.kind === "HOME" ? `${schoolName}` : page.title,
    sections: page.sections.map((section, idx) => {
      const component = section.component ?? section.componentId ?? "";
      const requiresSchoolApproval = /achievement|testimonial|alumni|principal|chairman|faculty|result|statistic|management|gallery|video|news|notice|event|announcement|affiliation|history|facility|transport|fee|curriculum|program|contact|download|school-app/i.test(component);
      return {
        ...section,
        id: deterministicUuid(`${schoolName}:${template.key}:${page.slug}:${idx}`),
        ...(!options.includeIllustrativeContent && requiresSchoolApproval ? { enabled: false } : {}),
      };
    }),
  }));
}
