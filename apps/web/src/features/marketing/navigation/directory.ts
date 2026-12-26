import {
  BookOpen,
  Building2,
  CircleHelp,
  Compass,
  GraduationCap,
  Landmark,
  Library,
  MessagesSquare,
  Monitor,
  Newspaper,
  School,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  marketingCompanyLinks,
  marketingResourceLinks,
  marketingRoutes as r,
  marketingSolutionLinks,
  productsMegaMenuGroups,
  type MarketingFeatureStatus,
  type TopNavigationItem,
} from "../config/marketing-config";
import type { EditorialPhotoKey } from "../content/editorial-photos";

export type Menu = Exclude<TopNavigationItem["id"], "pricing">;
export type Entry = { href: string; title: string; status?: MarketingFeatureStatus };
export type Group = { title: string; hindi: string; icon: LucideIcon; items: readonly Entry[] };

export const menuLabels = {
  products: "navProducts",
  solutions: "navSolutions",
  pricing: "navPricing",
  resources: "navResources",
  company: "navCompany",
} as const;

export const hindiLabels: Record<string, string> = {
  "/products/school-erp": "स्कूल ईआरपी",
  "/products/student-management": "छात्र प्रबंधन",
  "/products/admissions": "प्रवेश",
  "/products/hr-payroll": "कर्मचारी और वेतन",
  "/products/multi-branch": "एक से अधिक शाखाएँ",
  "/products/attendance": "हाज़िरी",
  "/products/timetable": "समय सारणी",
  "/products/homework": "होमवर्क और असाइनमेंट",
  "/products/examinations": "परीक्षाएँ",
  "/features": "सभी सुविधाएँ",
  "/products/fees-finance": "फ़ीस और खाते",
  "/products/library": "लाइब्रेरी",
  "/products/transport": "परिवहन",
  "/products/hostel": "छात्रावास",
  "/products/inventory": "सामग्री का रिकॉर्ड",
  "/products/school-website": "स्कूल वेबसाइट",
  "/products/communication": "स्कूल के संदेश",
  "/products/documents": "पहचान पत्र और प्रमाणपत्र",
  "/products/mobile-app": "मोबाइल ऐप",
  "/products/analytics": "विश्लेषण और रिपोर्ट",
  "/products/lms": "ऑनलाइन कक्षाएँ",
  "/products/automation": "ऑटोमेशन",
  "/solutions/school-owners": "स्कूल संचालक",
  "/solutions/principals": "प्रधानाचार्य",
  "/solutions/administrators": "प्रशासक",
  "/solutions/teachers": "शिक्षक",
  "/solutions/parents": "अभिभावक",
  "/solutions/students": "विद्यार्थी",
  "/solutions/accountants": "लेखाकार",
  "/solutions/school-operations": "संचालन टीम",
  "/solutions/multi-branch-schools": "कई शाखाओं वाले स्कूल",
  "/solutions/residential-schools": "आवासीय स्कूल",
  "/solutions/schools": "एक परिसर वाले स्कूल",
  "/solutions": "सभी समाधान",
  "/resources": "संसाधन केंद्र",
  "/blog": "ब्लॉग",
  "/help": "सहायता केंद्र",
  "/docs": "दस्तावेज़",
  "/tutorials": "ट्यूटोरियल",
  "/implementation": "शुरुआत कैसे करें",
  "/updates": "नए अपडेट",
  "/faq": "अक्सर पूछे जाने वाले सवाल",
  "/demo/school": "डेमो स्कूल खोलें",
  "/studio": "स्कूल स्टूडियो",
  "/tools": "निःशुल्क टूल",
  "/templates": "वेबसाइट टेम्पलेट",
  "/about": "आर्कलिवो के बारे में",
  "/company/vision": "हमारा उद्देश्य",
  "/careers": "करियर",
  "/trust-center": "सुरक्षा केंद्र",
  "/customer-support": "ग्राहक सहायता",
  "/contact": "संपर्क करें",
  "/partners": "पार्टनर बनें",
  "/pricing-calculator": "मूल्य कैलकुलेटर",
  "/technology": "हमारी तकनीक",
  "/brand": "ब्रांड और मीडिया",
  "/product": "प्लैटफ़ॉर्म देखें",
  "/tour": "प्रोडक्ट टूर",
  "/getting-started": "पहले कदम",
  "/customers": "स्कूलों के अनुभव",
  "/status": "सेवा की स्थिति",
  "/roadmap": "आगामी सुविधाएँ",
  "/security": "सुरक्षा",
  "/academy": "आर्कलिवो अकादमी",
  "/compare": "तुलना करें",
  "/pricing": "प्लान और कीमतें",
  "/request-quote": "कोटेशन माँगें",
  "/request-callback": "कॉल का अनुरोध करें",
  "/privacy": "गोपनीयता नीति",
  "/terms": "नियम और शर्तें",
  "/refund-policy": "रिफ़ंड नीति",
  "/cancellation-policy": "रद्द करने की नीति",
  "/cookie-policy": "कुकी नीति",
  "/acceptable-use": "उपयोग नीति",
  "/data-protection": "डेटा सुरक्षा",
};

export function label(entry: Entry, hi: boolean) {
  return hi ? (hindiLabels[entry.href] ?? entry.title) : entry.title;
}

const extra: Entry[] = [
  { href: r.demoSchool, title: "Demo school" },
  { href: r.studio, title: "School Studio" },
  { href: r.tools, title: "Free tools" },
  { href: r.pricingCalculator, title: "Pricing calculator" },
  { href: r.product, title: "Platform overview" },
  { href: r.tour, title: "Take a tour" },
  { href: r.gettingStarted, title: "Getting started" },
  { href: r.customers, title: "Customer stories" },
  { href: r.systemStatus, title: "Platform status" },
  { href: r.roadmap, title: "Product roadmap" },
  { href: r.security, title: "Security" },
  { href: r.academy, title: "Arclivo Academy" },
  { href: r.compare, title: "Compare systems" },
  { href: r.pricing, title: "Pricing plans" },
  { href: r.requestQuote, title: "Request a quote" },
  { href: r.requestCallback, title: "Request a callback" },
  { href: r.dataProtection, title: "Data protection" },
  { href: "/solutions/schools", title: "Single campus schools" },
  { href: "/solutions", title: "All solutions" },
  { href: "/products/lms", title: "Digital classrooms" },
  { href: "/products/automation", title: "Automation" },
];

const directory = new Map(
  [
    ...productsMegaMenuGroups.flatMap((g) => g.items),
    ...marketingSolutionLinks,
    ...marketingResourceLinks,
    ...marketingCompanyLinks,
    ...extra,
  ].map((item) => [item.href, item]),
);

export function links(...routes: string[]): Entry[] {
  return routes.map((href) => {
    const item = directory.get(href);
    if (!item) throw new Error(`Unknown public navigation link: ${href}`);
    return item;
  });
}

const productSections: Record<string, [string, LucideIcon]> = {
  "01": ["प्रशासन और कर्मचारी", Landmark],
  "02": ["पढ़ाई और कक्षाएँ", GraduationCap],
  "03": ["खाते और स्कूल संचालन", Wallet],
  "04": ["डिजिटल स्कूल", Monitor],
};

export const sections: Record<Menu, Group[]> = {
  products: productsMegaMenuGroups.map((group) => {
    const [hindi, icon] = productSections[group.number]!;
    return { title: group.category, hindi, icon, items: group.items };
  }),
  solutions: [
    {
      title: "School leadership",
      hindi: "स्कूल प्रबंधन",
      icon: Building2,
      items: links(
        "/solutions/school-owners",
        "/solutions/principals",
        "/solutions/administrators",
        "/solutions/accountants",
      ),
    },
    {
      title: "School community",
      hindi: "स्कूल समुदाय",
      icon: Users,
      items: links(
        "/solutions/teachers",
        "/solutions/parents",
        "/solutions/students",
        "/solutions/school-operations",
      ),
    },
    {
      title: "School type",
      hindi: "स्कूल का प्रकार",
      icon: School,
      items: links(
        "/solutions/schools",
        "/solutions/multi-branch-schools",
        "/solutions/residential-schools",
      ),
    },
  ],
  resources: [
    {
      title: "Guides & articles",
      hindi: "गाइड और लेख",
      icon: Newspaper,
      items: links(r.resources, r.blog, r.updates, r.academy),
    },
    {
      title: "Getting started",
      hindi: "शुरुआत करें",
      icon: BookOpen,
      items: links(r.helpCenter, r.docs, r.tutorials, r.implementation, r.faq),
    },
    {
      title: "Tools & demos",
      hindi: "टूल और डेमो",
      icon: Compass,
      items: links(r.demoSchool, r.studio, r.tools, r.templates, r.compare),
    },
  ],
  company: [
    {
      title: "About us",
      hindi: "हमारे बारे में",
      icon: Landmark,
      items: links(r.about, r.vision, r.careers, r.partners, r.brandCenter),
    },
    {
      title: "Trust & technology",
      hindi: "भरोसा और तकनीक",
      icon: ShieldCheck,
      items: links(r.trustCenter, r.technology, r.systemStatus, r.roadmap, r.security),
    },
    {
      title: "Talk to us",
      hindi: "हमसे बात करें",
      icon: MessagesSquare,
      items: links(r.contact, r.support, r.pricingCalculator, r.requestQuote, r.requestCallback),
    },
  ],
};

export const panels: Record<
  Menu,
  { name: string; photo: EditorialPhotoKey; feature: Entry; shortcuts: Entry[] }
> = {
  products: {
    name: "Products capabilities directory",
    photo: "school-morning-arrival",
    feature: { title: "Try the demo school", href: r.demoSchool },
    shortcuts: links(r.product, r.tour, r.studio, "/products/lms", "/products/automation"),
  },
  solutions: {
    name: "School solutions directory",
    photo: "school-leadership-planning",
    feature: { title: "See all solutions", href: "/solutions" },
    shortcuts: links(r.gettingStarted, r.tour, r.implementation),
  },
  resources: {
    name: "Resources and exploration directory",
    photo: "campus-library-collaboration",
    feature: { title: "Take a guided tour", href: r.tour },
    shortcuts: links(r.gettingStarted, r.roadmap, r.systemStatus),
  },
  company: {
    name: "Company and trust directory",
    photo: "campus-network-modern",
    feature: { title: "About Arclivo", href: r.about },
    shortcuts: links(r.customers, r.gettingStarted, r.dataProtection),
  },
};

export const footerGroups: Group[] = [
  {
    title: "Products",
    hindi: "उत्पाद",
    icon: Library,
    items: links(
      "/products/school-erp",
      "/products/student-management",
      "/products/admissions",
      "/products/attendance",
      "/products/timetable",
      "/products/fees-finance",
      "/products/examinations",
      "/products/hr-payroll",
      "/products/transport",
      "/products/school-website",
      "/products/mobile-app",
      r.features,
    ),
  },
  { title: "Solutions", hindi: "समाधान", icon: Users, items: marketingSolutionLinks },
  {
    title: "Resources",
    hindi: "संसाधन",
    icon: BookOpen,
    items: links(
      r.resources,
      r.blog,
      r.docs,
      r.tutorials,
      r.implementation,
      r.updates,
      r.faq,
      r.demoSchool,
      r.tour,
      r.studio,
    ),
  },
  {
    title: "Company",
    hindi: "कंपनी",
    icon: Landmark,
    items: links(
      r.about,
      r.vision,
      r.careers,
      r.partners,
      r.brandCenter,
      r.trustCenter,
      r.technology,
      r.systemStatus,
    ),
  },
  {
    title: "Support & sales",
    hindi: "सहायता और बिक्री",
    icon: CircleHelp,
    items: links(
      r.helpCenter,
      r.support,
      r.contact,
      r.pricing,
      r.pricingCalculator,
      r.requestQuote,
      r.requestCallback,
    ),
  },
];
