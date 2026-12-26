"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { Award, BadgeCheck, FileCheck2, Printer, QrCode } from "lucide-react";
import { cn } from "@arclivo/ui";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";

type DocumentKind = "student-id" | "employee-id" | "transfer-cert" | "bonafide";

const docSpecs: Record<
  DocumentKind,
  {
    label: string;
    title: string;
    description: string;
    sampleCode: string;
    holderName: string;
    holderMeta: string;
    extraLine: string;
    verifyPath: string;
  }
> = {
  "student-id": {
    label: "Student ID Card",
    title: "Custom-branded Student Identity Cards with QR verification",
    description:
      "Design portrait or landscape student cards using your school’s crest, accent colors, authorized signatory, and printable PDF/PNG generation.",
    sampleCode: "ID-2026-0814",
    holderName: "Aarav Sharma",
    holderMeta: "Class IX-B · Roll No. 14 · Admission #ARC-2024-0814",
    extraLine: "Academic Session 2026–27 · Main Campus",
    verifyPath: "/verify/id-card",
  },
  "employee-id": {
    label: "Employee ID Card",
    title: "Consistent Staff & Faculty Identification Cards",
    description:
      "Generate printable identity cards for teachers, administrative coordinators, and transport or support staff under the same school branding rules.",
    sampleCode: "EMP-2026-0192",
    holderName: "Mrs. Kavita Rao",
    holderMeta: "Senior Mathematics Faculty · Department of Academics",
    extraLine: "Staff Code EMP-192 · Verified Campus Access",
    verifyPath: "/verify/id-card",
  },
  "transfer-cert": {
    label: "Transfer Certificate",
    title: "Reviewed Transfer Certificates with clean audit history",
    description:
      "Draft, review, and approve official Transfer Certificates directly from verified student enrollment records with signatory seal and QR code.",
    sampleCode: "TC-2026-0048",
    holderName: "Rohan Deshmukh",
    holderMeta: "Completed Class X · Leaving Date: 31 March 2026",
    extraLine: "Approved by Principal · Template Version v2",
    verifyPath: "/verify/certificate",
  },
  bonafide: {
    label: "Bonafide & Academic Certificates",
    title: "Instant Bonafide & Merit Letters on reviewed templates",
    description:
      "Issue standardized Bonafide student confirmations or Academic Merit Certificates featuring school affiliation details, seal, and verification code.",
    sampleCode: "CERT-2026-0317",
    holderName: "Meera Nair",
    holderMeta: "Bonafide Student · Grade VII-A · Session 2026–27",
    extraLine: "Official School Seal & Principal Signatory Applied",
    verifyPath: "/verify/certificate",
  },
};

const faqs = [
  {
    question:
      "Can schools customize ID card and certificate templates with their own logo and signature?",
    answer:
      "Yes. School administrators upload their official school crest, principal signature, and school seal inside branding settings, choose colors and template versions, and preview outputs before issuing.",
  },
  {
    question: "How does public QR verification work?",
    answer:
      "Issued ID cards and certificates carry a verification reference code linked to the school's public `/verify/id-card` and `/verify/certificate` verification endpoints without exposing unrelated private student files.",
  },
  {
    question: "Can we print ID cards in batches for an entire class?",
    answer:
      "Yes. Built-in studio workflows support batch generation and PDF/PNG print downloads per class or branch.",
  },
] as const;

export function DocumentsCertificatesPage() {
  const [kind, setKind] = useState<DocumentKind>("student-id");
  const active = docSpecs[kind];

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="documents" demo="/book-demo?interest=school-erp" />
      <div id="explore" className={s.experience} data-page="documents">
        <section className={s.demo}>
          <div className={"marketing-container " + s.split}>
            <div>
              <div className={s.intro}>
                <p className={s.eyebrow}>Document studio</p>
                <h2 className={s.title}>One student, several documents.</h2>
                <p>
                  Select a document to see how the school uses the same student details on an ID
                  card or certificate.
                </p>
              </div>
            </div>
            <div className={s.example} data-dark={false}>
              <EditorialReveal delay={0.08} className="lg:col-span-6">
                <div className="space-y-5 rounded-[12px] border border-[#E4E7EC] bg-[#FFFFFF] p-6 shadow-[0_20px_44px_-24px_rgba(8,27,56,0.16)]">
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="tablist"
                    aria-label="Select school document type"
                  >
                    {(Object.keys(docSpecs) as DocumentKind[]).map((key) => {
                      const selected = key === kind;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => setKind(key)}
                          className={cn(
                            "cursor-pointer rounded-[6px] border px-3 py-1.5 text-xs font-semibold transition-colors",
                            selected
                              ? "border-[#1746D1] bg-[#1746D1] text-white"
                              : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                          )}
                        >
                          {docSpecs[key].label}
                        </button>
                      );
                    })}
                  </div>

                  <PlateSwitchPanel switchKey={kind}>
                    <div className="overflow-hidden rounded-[10px] border-2 border-[#081B38] bg-[#FFFFFF]">
                      <div className="flex items-center justify-between bg-[#081B38] px-5 py-3 text-white">
                        <div>
                          <p className="text-[10px] font-semibold tracking-[0.08em] text-[#93C5FD] uppercase">
                            Arclivo Demo Academy (Fictional)
                          </p>
                          <p className="marketing-font-display text-sm font-bold">{active.label}</p>
                        </div>
                        <span className="font-mono text-[11px] text-[#93C5FD]">
                          {active.sampleCode}
                        </span>
                      </div>

                      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1.5">
                          <p className="marketing-font-display text-lg font-bold text-[#081B38]">
                            {active.holderName}
                          </p>
                          <p className="text-xs font-medium text-[#101828]">{active.holderMeta}</p>
                          <p className="text-xs text-[#475467]">{active.extraLine}</p>
                        </div>

                        <div className="flex shrink-0 flex-col items-center justify-center rounded-[8px] border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-center">
                          <QrCode className="size-10 text-[#081B38]" aria-hidden="true" />
                          <span className="mt-1 font-mono text-[9px] text-[#475467]">
                            {active.verifyPath}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-[#F8FAFC] px-5 py-2.5 text-[11px] text-[#475467]">
                        <span>Principal Signatory &amp; Seal Verified</span>
                        <span className="font-semibold text-[#1746D1]">Print-Ready PDF / PNG</span>
                      </div>
                    </div>
                  </PlateSwitchPanel>

                  <p className="text-xs leading-relaxed text-[#475467]">{active.description}</p>
                </div>
              </EditorialReveal>
            </div>
          </div>
        </section>

        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-6 md:grid-cols-4">
              {[
                {
                  icon: BadgeCheck,
                  title: "Student & Staff IDs",
                  copy: "Issue portrait or landscape cards with student photos and roll details.",
                },
                {
                  icon: FileCheck2,
                  title: "TC & Bonafide Letters",
                  copy: "Draft, approve, and print certificates tied to verified records.",
                },
                {
                  icon: Printer,
                  title: "Template Versioning",
                  copy: "Manage school branding, affiliation headers, seals, and signatory stamps.",
                },
                {
                  icon: Award,
                  title: "Public QR Verification",
                  copy: "Verify card and certificate authenticity without exposing dossiers.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="space-y-2.5 rounded-[10px] border border-[#E4E7EC] bg-[#F8FAFC] p-6"
                  >
                    <span className="flex size-9 items-center justify-center rounded-[8px] bg-[#EFF5FF] text-[#1746D1]">
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <h2 className="marketing-font-display text-base font-bold text-[#081B38]">
                      {item.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-[#475467]">{item.copy}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <ProductFaqSection items={faqs} />

        <RelatedDestinationsBand
          prevLink={{ label: "School Communication", href: "/products/communication" }}
          nextLink={{ label: "School Website Builder", href: "/products/school-website" }}
          items={[
            {
              category: "Product",
              title: "Student Information System",
              summary: "Maintain verified student dossiers, guardians, and class history.",
              href: "/products/student-management",
            },
            {
              category: "Product",
              title: "Admission Management",
              summary: "Collect admission certificates and onboard enrolled students seamlessly.",
              href: "/products/admissions",
            },
            {
              category: "Solution",
              title: "For School Administrators",
              summary: "Streamline student records, certificates, fees, and office tasks.",
              href: "/solutions/administrators",
            },
          ]}
        />
      </div>
      <PageClose
        page="documents"
        primaryHref="/book-demo?interest=school-erp"
        secondaryHref="/products/student-management"
        secondaryLabel="Student records"
      />
    </main>
  );
}
