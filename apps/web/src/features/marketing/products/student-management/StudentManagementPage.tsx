"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { CheckCircle2, FileBadge2, FolderCheck, ShieldCheck, UserCheck } from "lucide-react";
import { cn } from "@arclivo/ui";

import { PlateSwitchPanel } from "../../motion/MarketingMotion";

type DossierTabId = "profile" | "guardians" | "documents" | "lifecycle";

const dossierTabs: readonly {
  id: DossierTabId;
  label: string;
  heading: string;
  summary: string;
  entries: readonly { key: string; value: string; note: string }[];
}[] = [
  {
    id: "profile",
    label: "Profile & Academics",
    heading: "Complete academic identity in one school-scoped record",
    summary:
      "Track class and section enrollments, roll numbers, academic term history, attendance percentages, and published assessment grades without duplicate registers.",
    entries: [
      {
        key: "Student ID & Admission No.",
        value: "ARC-2024-0814 · Class IX-B",
        note: "Roll #14 · Main Campus",
      },
      {
        key: "Current Attendance",
        value: "94.6% (Term 2026–27)",
        note: "Unmarked periods excluded",
      },
      { key: "Published Progress", value: "Mid-Term Cleared", note: "Report card PDF ready" },
    ],
  },
  {
    id: "guardians",
    label: "Guardians & Siblings",
    heading: "Explicitly verified family links—never guessed by surname",
    summary:
      "Parents and emergency contacts are connected through school-verified guardianship records, enabling sibling fee views and authorized pickup checks.",
    entries: [
      {
        key: "Primary Guardian",
        value: "Mrs. Kavita Sharma (Verified)",
        note: "Parent Portal & Fee Access",
      },
      {
        key: "Linked Sibling",
        value: "Meera Sharma · Class V-A",
        note: "Shared Family View Enabled",
      },
      {
        key: "Gate Pickup Policy",
        value: "Verified Guardian Only",
        note: "Cross-checked at reception",
      },
    ],
  },
  {
    id: "documents",
    label: "Documents & ID Cards",
    heading: "Private student files stored separately from public site media",
    summary:
      "Transfer certificates, birth proofs, medical forms, ID cards, and bonafide letters stay behind authenticated role permissions.",
    entries: [
      {
        key: "Student ID Card",
        value: "Card #ID-2026-0814",
        note: "QR verified via /verify/id-card",
      },
      {
        key: "Transfer & Birth Record",
        value: "Private Vault Storage",
        note: "MIME-validated internal stream",
      },
      { key: "Bonafide Letter", value: "Template Ready", note: "Signatory & seal configurable" },
    ],
  },
  {
    id: "lifecycle",
    label: "Promotions & Lifecycle",
    heading: "Year-over-year progression with full historical memory",
    summary:
      "Promote cohorts at academic session end, issue transfer certificates upon exit, and preserve prior year records for audits.",
    entries: [
      {
        key: "Session 2025–26",
        value: "Class VIII-B (Completed)",
        note: "Historical marks preserved",
      },
      { key: "Session 2026–27", value: "Class IX-B (Active)", note: "Fee & transport linked" },
      { key: "Promotion Gate", value: "Principal Confirmed", note: "Batch preview before commit" },
    ],
  },
];

const sisCapabilities = [
  {
    icon: UserCheck,
    title: "Longitudinal Student Profiles",
    detail:
      "Maintain demographic details, admission number history, house/wing assignments, and active enrollment state.",
  },
  {
    icon: ShieldCheck,
    title: "Guardian Verification & Safeguarding",
    detail:
      "Student accounts remain school-provisioned with zero public minor directories or open self-registration.",
  },
  {
    icon: FolderCheck,
    title: "Private Student Document Vault",
    detail:
      "Upload admission proofs, medical records, and previous marksheets with tenant-isolated access control.",
  },
  {
    icon: FileBadge2,
    title: "ID Cards, Promotions & Certificates",
    detail:
      "Issue printable student ID cards, bonafide letters, and transfer certificates tied straight to student records.",
  },
] as const;

const faqs = [
  {
    question: "Can parents view multiple children under one account?",
    answer:
      "Yes. When a school verifies a guardian against multiple enrolled siblings, the parent switches between each child's attendance, homework, fees, and report cards from one sign-in.",
  },
  {
    question: "Are student documents visible on public school websites?",
    answer:
      "No. Student rosters, photos, and uploaded certificates live in private tenant-isolated storage behind authenticated role checks and never appear on public school website routes.",
  },
  {
    question: "What happens to historical records when a student is promoted or transferred?",
    answer:
      "Closed academic sessions keep past class enrollments, attendance totals, fee receipts, and examination report cards intact for future reference or transcript requests.",
  },
] as const;

export function StudentManagementPage() {
  const [activeTab, setActiveTab] = useState<DossierTabId>("profile");
  const currentTab = dossierTabs.find((t) => t.id === activeTab) ?? dossierTabs[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="student-management" demo="/book-demo?interest=school-erp" />
      <div id="explore" className={s.experience} data-page="student-management">
        {/* INTERACTIVE STUDENT DOSSIER DEMONSTRATION */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Interactive Record Preview</span>
                <h2 className={s.title}>Inside a student record.</h2>
              </div>
              <span className="w-fit rounded-[5px] bg-[#EFF5FF] px-3 py-1 text-xs font-semibold text-[#1746D1]">
                Illustrative Fictional Record · Aarav Sharma
              </span>
            </div>

            <div className="grid gap-8 lg:grid-cols-12">
              {/* Student Summary Card + Tab Switcher */}
              <aside className="space-y-4 lg:col-span-4">
                <div className="rounded-[12px] border border-[#E4E7EC] bg-[#081B38] p-6 text-white">
                  <p className="text-[11px] font-semibold tracking-[0.08em] text-[#93C5FD] uppercase">
                    Fictional Student Profile
                  </p>
                  <p className="marketing-font-display mt-2 text-xl font-bold">Aarav Sharma</p>
                  <p className="mt-1 text-xs text-[#B6C5DC]">
                    Admission No: ARC-2024-0814 · Grade IX-B
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded-[4px] border border-[#1C3764] bg-[#0E274E] px-2.5 py-1 text-[#93C5FD]">
                      Active Enrollment
                    </span>
                    <span className="rounded-[4px] border border-[#1C3764] bg-[#0E274E] px-2.5 py-1 text-[#93C5FD]">
                      Guardian Verified
                    </span>
                  </div>
                </div>

                <div role="tablist" aria-label="Student dossier views" className="space-y-2">
                  {dossierTabs.map((tab) => {
                    const selected = tab.id === activeTab;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between rounded-[8px] border px-4 py-3 text-left text-sm font-semibold transition-colors",
                          selected
                            ? "border-[#1746D1] bg-[#1746D1] text-white"
                            : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                        )}
                      >
                        <span>{tab.label}</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Right Dossier Panel */}
              <div
                role="tabpanel"
                aria-label={currentTab.label}
                className="rounded-[12px] border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:col-span-8 lg:p-8"
              >
                <PlateSwitchPanel switchKey={currentTab.id} className="space-y-6">
                  <div className="space-y-2 border-b border-[#E4E7EC] pb-5">
                    <h3 className="marketing-h3 text-[#081B38]">{currentTab.heading}</h3>
                    <p className="text-sm leading-relaxed text-[#475467]">{currentTab.summary}</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    {currentTab.entries.map((entry) => (
                      <div
                        key={entry.key}
                        className="space-y-1.5 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-4"
                      >
                        <p className="text-[11px] font-semibold text-[#475467] uppercase">
                          {entry.key}
                        </p>
                        <p className="marketing-font-display text-base font-bold text-[#081B38]">
                          {entry.value}
                        </p>
                        <p className="text-xs text-[#475467]">{entry.note}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-start gap-2.5 rounded-[8px] border border-[#D5E2FA] bg-[#EFF5FF] p-4 text-xs text-[#081B38]">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[#1746D1]"
                      aria-hidden="true"
                    />
                    <span>
                      Changes to student class, transport stops, or fee concessions update connected
                      school desks without duplicate data entry.
                    </span>
                  </div>
                </PlateSwitchPanel>
              </div>
            </div>
          </div>
        </section>

        {/* CORE CAPABILITIES */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {sisCapabilities.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="space-y-3 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                  >
                    <span className="flex size-9 items-center justify-center rounded-[8px] bg-[#EFF5FF] text-[#1746D1]">
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="marketing-font-display text-base font-bold text-[#081B38]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#475467]">{item.detail}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <ProductFaqSection items={faqs} />

        <RelatedDestinationsBand
          prevLink={{ label: "Complete School ERP", href: "/products/school-erp" }}
          nextLink={{ label: "Admission Management", href: "/products/admissions" }}
          items={[
            {
              category: "Product",
              title: "Admission Management",
              summary:
                "Track enquiries, review documents, and convert admitted applicants straight into student rosters.",
              href: "/products/admissions",
            },
            {
              category: "Product",
              title: "ID Cards & Certificates",
              summary:
                "Design school-branded ID cards, bonafide letters, and transfer certificates with QR verification.",
              href: "/products/documents",
            },
            {
              category: "Solution",
              title: "For School Administrators",
              summary:
                "Coordinate daily admissions, records, fees, and documents from one calm workspace.",
              href: "/solutions/administrators",
            },
          ]}
        />
      </div>
      <PageClose
        page="student-management"
        primaryHref="/book-demo?interest=school-erp"
        secondaryHref="/demo/school"
        secondaryLabel="Try the demo school"
      />
    </main>
  );
}
