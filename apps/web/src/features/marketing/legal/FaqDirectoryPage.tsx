"use client";
import Link from "next/link";
import { useState, useMemo } from "react";
import { Plus, Minus } from "lucide-react";
import { useMarketingLocale } from "../localization";
import { Find, Empty } from "../reading/Library";
import { EndLinks } from "../reading/Reader";
import s from "../reading/reading.module.css";
import { editorialFaqItems } from "../content/roles-automation-data";
interface FaqEntry {
  id: string;
  category:
    | "General Product Information"
    | "School Setup"
    | "Student Management"
    | "Academic Features"
    | "Fees and Payments"
    | "Mobile Applications"
    | "School Branding"
    | "Multi-Branch Management"
    | "Data Migration"
    | "Security"
    | "Customer Support"
    | "Subscription Information";
  question: string;
  answer: string;
  relatedHref?: string;
  relatedLabel?: string;
}

const FAQ_CATEGORIES: readonly FaqEntry["category"][] = [
  "General Product Information",
  "School Setup",
  "Student Management",
  "Academic Features",
  "Fees and Payments",
  "Mobile Applications",
  "School Branding",
  "Multi-Branch Management",
  "Data Migration",
  "Security",
  "Customer Support",
  "Subscription Information",
] as const;

const FAQ_DIRECTORY_ENTRIES: readonly FaqEntry[] = [
  {
    id: editorialFaqItems[0]!.id,
    category: "General Product Information",
    question: editorialFaqItems[0]!.question,
    answer: editorialFaqItems[0]!.answer,
    relatedHref: "/product",
    relatedLabel: "Explore Platform Overview",
  },
  {
    id: "onboarding-setup",
    category: "School Setup",
    question: "What steps are involved when starting with Arclivo School Cloud?",
    answer:
      "Schools begin by confirming classes, academic sessions, departments, and master student/staff rosters inside our structured 10-stage implementation sequence—without promising fixed blanket timelines.",
    relatedHref: "/implementation",
    relatedLabel: "Review Implementation Guide",
  },
  {
    id: "admissions-conversion",
    category: "Student Management",
    question: "How do online admissions transition into enrolled student cohorts?",
    answer:
      "Reviewed applications convert cleanly inside the School ERP admissions pipeline into active class section enrollments with verified guardian records, preventing manual re-entry across separate lists.",
    relatedHref: "/products/student-management",
    relatedLabel: "Student Management Details",
  },
  {
    id: editorialFaqItems[3]!.id,
    category: "Academic Features",
    question: editorialFaqItems[3]!.question,
    answer: editorialFaqItems[3]!.answer,
    relatedHref: "/products/timetable",
    relatedLabel: "View Timetable & Academics",
  },
  {
    id: "exam-moderation",
    category: "Academic Features",
    question: "How are examination marks validated prior to guardian or student publication?",
    answer:
      "Faculty enter marks against approved subject assessments before authorized moderators review and lock examination results prior to publishing report views.",
    relatedHref: "/products/examinations",
    relatedLabel: "Examinations Module",
  },
  {
    id: "fee-ledger-accuracy",
    category: "Fees and Payments",
    question: "How does Arclivo handle currency precision, receipts, and institutional payroll?",
    answer:
      "Fee schedules, invoices, and payroll calculations store monetary amounts in exact minor integer units and pair verified settlements with balanced double-entry accounting records.",
    relatedHref: "/products/fees-finance",
    relatedLabel: "Fees & Finance Overview",
  },
  {
    id: editorialFaqItems[1]!.id,
    category: "Mobile Applications",
    question: editorialFaqItems[1]!.question,
    answer: editorialFaqItems[1]!.answer,
    relatedHref: "/products/mobile-app",
    relatedLabel: "Inspect Mobile Architecture",
  },
  {
    id: "android-signing-readiness",
    category: "Mobile Applications",
    question: "Are direct-download signed Android APKs immediately issued on every server?",
    answer:
      "Generating signed production Android binaries requires a configured Java JDK, Android SDK, and release signing setup on the build host. School-branded Android APK and Safari iPhone PWA flows remain in Preview readiness where those host tools are not configured.",
    relatedHref: "/help/android-applications",
    relatedLabel: "Mobile App Help Guides",
  },
  {
    id: editorialFaqItems[2]!.id,
    category: "School Branding",
    question: editorialFaqItems[2]!.question,
    answer: editorialFaqItems[2]!.answer,
    relatedHref: "/templates",
    relatedLabel: "Browse Website Templates",
  },
  {
    id: "public-website-draft-safety",
    category: "School Branding",
    question: "Do website design updates interrupt a school's live public site?",
    answer:
      "No. School website templates, theme colors, and section updates edit cleanly inside isolated drafts and switch atomically only when an authorized reviewer triggers a release.",
    relatedHref: "/products/school-website",
    relatedLabel: "School Website Builder",
  },
  {
    id: "multi-branch-ops",
    category: "Multi-Branch Management",
    question:
      "Can one educational trust or school group manage multiple campuses in one environment?",
    answer:
      "Yes. Multi-branch school organizations isolate branch staff permissions while maintaining unified institutional visibility across academic sessions, admissions pipelines, and financial summaries.",
    relatedHref: "/solutions/multi-branch-schools",
    relatedLabel: "Multi-Branch Solutions",
  },
  {
    id: "data-migration-prep",
    category: "Data Migration",
    question: "What preparation helps existing school spreadsheets move cleanly into Arclivo?",
    answer:
      "Reconcile active admission numbers, section divisions, verified guardian contacts, and opening fee balances prior to import using the preparation checklist in our Implementation Guide.",
    relatedHref: "/implementation",
    relatedLabel: "Open Data Preparation Checklist",
  },
  {
    id: editorialFaqItems[4]!.id,
    category: "Security",
    question: editorialFaqItems[4]!.question,
    answer: editorialFaqItems[4]!.answer,
    relatedHref: "/trust-center",
    relatedLabel: "Visit Security & Trust Center",
  },
  {
    id: "onboarding-sequence",
    category: "Customer Support",
    question: "How can an existing school administrator submit an operational support ticket?",
    answer:
      "Authenticated school staff sign in via Portal Login (`/login`) to open tenant-scoped support requests directly inside their workspace—protecting student and ledger context from unauthenticated public channels.",
    relatedHref: "/customer-support",
    relatedLabel: "Visit Customer Support",
  },
  {
    id: "commercial-pricing-status",
    category: "Subscription Information",
    question:
      "Why does the public Pricing configurator show consultation guidance when no commercial rates are displayed?",
    answer:
      "Arclivo publishes recurring subscription rates dynamically from the active approved billing catalog only. Unapproved internal seed tiers remain hidden until finalized commercial pricing is published.",
    relatedHref: "/pricing",
    relatedLabel: "Open Pricing Configurator",
  },
];

export function FaqDirectoryPage() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [openId, setOpenId] = useState<string | null>(FAQ_DIRECTORY_ENTRIES[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_DIRECTORY_ENTRIES.filter((entry) => {
      const catOk = selectedCategory === "All" || entry.category === selectedCategory;
      const qOk =
        !q ||
        entry.question.toLowerCase().includes(q) ||
        entry.answer.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [query, selectedCategory]);

  const hi = useMarketingLocale().locale === "hi";
  const clear = () => {
    setQuery("");
    setSelectedCategory("All");
  };
  return (
    <main className={s.page} id="main-content">
      <section className={s.assist} data-light>
        <div className="marketing-container">
          <p className={s.kicker}>{hi ? "आम सवाल" : "Frequently asked questions"}</p>
          <h1>
            {hi ? "हर विभाग के लिए" : "Direct answers across"}{" "}
            <em>{hi ? "सीधे जवाब।" : "every department."}</em>
          </h1>
          <Find
            value={query}
            change={setQuery}
            label={hi ? "सवाल खोजें" : "Search frequently asked questions"}
            hint={hi ? "अपने सवाल खोजें" : "Search by question or topic"}
          />
        </div>
      </section>
      <section className={"marketing-container " + s.directory}>
        <aside>
          <label className={s.mobilePicker}>
            Topic
            <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
              {["All", ...FAQ_CATEGORIES].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <nav className={s.side} aria-label="FAQ topics">
            <p>Topics</p>
            {["All", ...FAQ_CATEGORIES].map((c) => (
              <button
                key={c}
                aria-pressed={selectedCategory === c}
                onClick={() => setSelectedCategory(c)}
              >
                {c}
              </button>
            ))}
          </nav>
        </aside>
        <div className={s.faq}>
          <p role="status" className={s.kicker}>
            {filtered.length} {filtered.length === 1 ? "question" : "questions"}
          </p>
          {filtered.length ? (
            filtered.map((item) => {
              const opened = item.id === openId;
              const Icon = opened ? Minus : Plus;
              return (
                <article key={item.id}>
                  <h2>
                    <button
                      type="button"
                      aria-controls={"answer-" + item.id}
                      aria-expanded={opened}
                      onClick={() => setOpenId(opened ? null : item.id)}
                    >
                      {item.question}
                      <Icon size={20} aria-hidden />
                    </button>
                  </h2>
                  <div hidden={!opened} id={"answer-" + item.id}>
                    <p>{item.answer}</p>
                    {item.relatedHref && item.relatedLabel && (
                      <Link className={s.textLink} href={item.relatedHref}>
                        {item.relatedLabel} →
                      </Link>
                    )}
                  </div>
                </article>
              );
            })
          ) : (
            <Empty reset={clear} />
          )}
        </div>
      </section>
      <EndLinks
        links={[
          ["Help centre", "/help"],
          ["Contact us", "/contact"],
          ["Book a demo", "/book-demo"],
        ]}
      />
    </main>
  );
}
