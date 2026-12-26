"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { Info, Mail, Megaphone, MessageSquare, ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";

import { PlateSwitchPanel } from "../../motion/MarketingMotion";

type CommTab = "circulars" | "inbox" | "consent" | "channels";

const channelReadiness = [
  {
    channel: "In-App Portal Announcements & Circulars",
    status: "Active in Platform",
    note: "Built-in audience targeting by branch, class, section, or role.",
  },
  {
    channel: "In-App Parent & Staff Conversations Inbox",
    status: "Active in Platform",
    note: "Structured school-scoped threads with read history and safeguarding.",
  },
  {
    channel: "SMTP Email, DLT SMS & Meta WhatsApp Business",
    status: "Requires School Provider Config",
    note: "Runs in sandbox/simulated mode until school credentials and live delivery flags are enabled.",
  },
  {
    channel: "Web Push / Native Mobile Push Notifications",
    status: "Config Foundation Only",
    note: "Web push requires VAPID keys; native mobile push (`MOBILE_FCM_APNS`) is not yet operational.",
  },
] as const;

const faqs = [
  {
    question: "Can schools send WhatsApp or SMS messages immediately without setup?",
    answer:
      "In-app announcements, circulars, and portal inbox conversations work out of the box. External SMS, SMTP Email, and Meta WhatsApp Business require the school to configure its own provider credentials and enable live delivery—otherwise the system runs safely in sandbox mode.",
  },
  {
    question: "How are minor students protected inside school messaging?",
    answer:
      "Student communication follows school safeguarding policies with role-scoped audiences, verified guardian links, and zero open public messaging between unverified contacts.",
  },
  {
    question: "Does Arclivo track delivery logs and recipient consent?",
    answer:
      "Yes. Communication templates, recipient consent preferences, suppression lists, and delivery status logs (including simulated vs live indicators) stay visible inside the school communication desk.",
  },
] as const;

export function CommunicationHubPage() {
  const [activeTab, setActiveTab] = useState<CommTab>("circulars");

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="communication" demo="/book-demo?interest=complete-platform" />
      <div id="explore" className={s.experience} data-page="communication">
        {/* COMMUNICATION JOURNEY PREVIEW */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Communication Journey</span>
                <h2 className={s.title}>Who received the message?</h2>
              </div>

              <div
                role="tablist"
                aria-label="Communication workspace views"
                className="flex flex-wrap gap-2"
              >
                {(
                  [
                    { id: "circulars", label: "Circulars & Notices" },
                    { id: "inbox", label: "Portal Inbox" },
                    { id: "consent", label: "Consent & Templates" },
                    { id: "channels", label: "Channel Readiness" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      "cursor-pointer rounded-[8px] border px-3.5 py-2 text-xs font-semibold transition-colors",
                      activeTab === item.id
                        ? "border-[#1746D1] bg-[#1746D1] text-white"
                        : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:p-8">
              <PlateSwitchPanel switchKey={activeTab}>
                {activeTab === "channels" ? (
                  <div className="space-y-4">
                    <div className="flex items-start gap-2.5 rounded-[8px] border border-[#D5E2FA] bg-[#EFF5FF] p-4 text-xs text-[#081B38]">
                      <Info className="mt-0.5 size-4 shrink-0 text-[#1746D1]" aria-hidden="true" />
                      <span>
                        Arclivo distinguishes built-in portal messaging from external provider
                        channels that require school-owned SMTP, DLT SMS, or Meta WhatsApp Business
                        credentials.
                      </span>
                    </div>
                    <div className="overflow-hidden rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF]">
                      <ul className="divide-y divide-[#E4E7EC]">
                        {channelReadiness.map((ch) => (
                          <li
                            key={ch.channel}
                            className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="text-sm font-bold text-[#081B38]">{ch.channel}</p>
                              <p className="text-xs text-[#475467]">{ch.note}</p>
                            </div>
                            <span
                              className={cn(
                                "w-fit shrink-0 rounded-[5px] px-2.5 py-1 text-xs font-semibold",
                                ch.status.includes("Active")
                                  ? "bg-[#D1FAE5] text-[#065F46]"
                                  : "bg-[#FEF3C7] text-[#78350F]",
                              )}
                            >
                              {ch.status}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                    <div className="space-y-4 lg:col-span-6">
                      <h3 className="marketing-h3 text-[#081B38]">
                        {activeTab === "circulars" &&
                          "Target announcements by branch, class, or role."}
                        {activeTab === "inbox" && "Structured two-way school inbox threads."}
                        {activeTab === "consent" &&
                          "Respect parent preferences, quiet hours, and templates."}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#475467]">
                        {activeTab === "circulars" &&
                          "Publish winter timing circulars, PTM schedules, or exam timetables inside the school portal without phone numbers leaking across public chat groups."}
                        {activeTab === "inbox" &&
                          "Keep parent inquiries, fee clarifications, and teacher responses inside traceable school conversations tied to verified memberships."}
                        {activeTab === "consent" &&
                          "Manage approved message templates, opt-out suppressions, and outbox retry history before any communication dispatches."}
                      </p>
                    </div>
                    <div className="space-y-3 lg:col-span-6">
                      {[
                        {
                          title:
                            activeTab === "circulars"
                              ? "Annual Sports Day Notice · Classes I–X"
                              : activeTab === "inbox"
                                ? "Thread #INB-412 · Term Fee Clarification"
                                : "Consent Check · Verified Guardian",
                          meta:
                            activeTab === "circulars"
                              ? "Targeted to Parents & Teachers · In-App Published"
                              : activeTab === "inbox"
                                ? "Accounts Desk ↔ Verified Parent"
                                : "Suppressed numbers excluded prior to queue",
                          badge: "Verified",
                        },
                        {
                          title:
                            activeTab === "circulars"
                              ? "Board Practical Schedule Circular"
                              : activeTab === "inbox"
                                ? "Thread #INB-418 · Bus Stop Timing Query"
                                : "Delivery Audit Log",
                          meta:
                            activeTab === "circulars"
                              ? "Targeted to Senior Secondary Cohorts"
                              : activeTab === "inbox"
                                ? "Transport Desk · Closed with Resolution"
                                : "Separates simulated tests from live sends",
                          badge: "Logged",
                        },
                      ].map((row) => (
                        <div
                          key={row.title}
                          className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-4 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#081B38]">{row.title}</p>
                            <p className="mt-0.5 text-[#475467]">{row.meta}</p>
                          </div>
                          <span className="shrink-0 rounded-[4px] bg-[#EFF5FF] px-2.5 py-1 font-semibold text-[#1746D1]">
                            {row.badge}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </PlateSwitchPanel>
            </div>
          </div>
        </section>

        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-6 md:grid-cols-4">
              {[
                {
                  icon: Megaphone,
                  title: "School Circulars",
                  copy: "Publish priority announcements across selected branches and grades.",
                },
                {
                  icon: MessageSquare,
                  title: "Unified Inbox",
                  copy: "Keep parent and staff conversations accountable inside portal threads.",
                },
                {
                  icon: ShieldCheck,
                  title: "Consent & Suppression",
                  copy: "Respect opt-outs and approved message templates across campaigns.",
                },
                {
                  icon: Mail,
                  title: "Configurable Gateways",
                  copy: "Connect school-owned SMTP, DLT SMS, or WhatsApp providers when ready.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="space-y-2.5 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-5"
                  >
                    <span className="flex size-9 items-center justify-center rounded-[8px] bg-[#EFF5FF] text-[#1746D1]">
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="marketing-font-display text-sm font-bold text-[#081B38]">
                      {item.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#475467]">{item.copy}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <ProductFaqSection items={faqs} />

        <RelatedDestinationsBand
          prevLink={{ label: "Inventory Management", href: "/products/inventory" }}
          nextLink={{ label: "ID Cards & Certificates", href: "/products/documents" }}
          items={[
            {
              category: "Product",
              title: "Automation",
              summary:
                "Trigger rule-based reminders with consent conditions and approval checkpoints.",
              href: "/products/automation",
            },
            {
              category: "Solution",
              title: "For Parents",
              summary:
                "See how families view official circulars and school updates without clutter.",
              href: "/solutions/parents",
            },
            {
              category: "Product",
              title: "Mobile Experience",
              summary: "Deliver school-branded web and mobile portal access from your own domain.",
              href: "/products/mobile-app",
            },
          ]}
        />
      </div>
      <PageClose
        page="communication"
        primaryHref="/book-demo?interest=complete-platform"
        secondaryHref="/products/automation"
        secondaryLabel="Automation"
      />
    </main>
  );
}
