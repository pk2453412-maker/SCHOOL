"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import { useState } from "react";
import { Bell, Bus, CalendarCheck2, FileCheck2, Receipt, Smartphone } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";

const fictionalChildren = [
  {
    id: "aarav",
    name: "Aarav Deshmukh",
    grade: "Class VII-A · Roll 14",
    attendanceToday: "Present (Marked 08:38 AM)",
    homeworkDue: "Linear Equations Worksheet #4 · Due Friday",
    latestResult: "Unit Assessment I Published · Download Report Card",
    busInfo: "Morning Route R-04 · Green Park Stop (07:35 AM)",
    feeStatus: "Term II Receipt Issued (₹19,500) · Next Due: Oct 10",
    latestNotice: "Annual Science Exhibition guidelines shared for Class VI–VIII families.",
  },
  {
    id: "anaya",
    name: "Anaya Deshmukh",
    grade: "Class III-B · Roll 07",
    attendanceToday: "Present (Marked 08:40 AM)",
    homeworkDue: "EVS Plant Parts Sketchbook Activity · Due Monday",
    latestResult: "Term I Continuous Assessment Available",
    busInfo: "Morning Route R-04 · Green Park Stop (07:35 AM)",
    feeStatus: "Quarter 2 Paid · Official Receipt Verified",
    latestNotice: "Class III Reading Club book issue starts every Wednesday.",
  },
] as const;

export function ParentsSolutionPage() {
  const [childIdx, setChildIdx] = useState(0);
  const activeChild = fictionalChildren[childIdx] ?? fictionalChildren[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="Parents" />
      <div id="explore" className={s.experience} data-page="Parents">
        {/* Split Editorial Showcase + Realistic Parent Mobile Feed */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container grid gap-12 py-16 lg:grid-cols-12 lg:items-center lg:py-22">
            <div className="space-y-6 lg:col-span-6">
              <span className={s.eyebrow}>Family preview</span>
              <h2 className={s.title}>Two children, one sign-in.</h2>
              <p className="text-base leading-relaxed text-[#475467]">
                Guardians linked officially by the school office can inspect attendance,
                assignments, report cards, fee invoices, and transport stop timings for siblings
                across primary and senior classes.
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  {
                    icon: CalendarCheck2,
                    title: "Attendance & Leave",
                    copy: "View present/absent status and submit leave applications to homeroom teachers.",
                  },
                  {
                    icon: FileCheck2,
                    title: "Homework & Results",
                    copy: "See due assignments and download verified examination report cards when published.",
                  },
                  {
                    icon: Receipt,
                    title: "Clear Fee Receipts",
                    copy: "Access upcoming fee dues and past sequential receipts without visiting the school counter.",
                  },
                  {
                    icon: Bus,
                    title: "Route & Stop Details",
                    copy: "Review assigned vehicle number, bus stop, and morning/afternoon schedule details.",
                  },
                ].map((pt) => {
                  const Icon = pt.icon;
                  return (
                    <div
                      key={pt.title}
                      className="space-y-1.5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4"
                    >
                      <div className="flex items-center gap-2 text-sm font-bold text-[#081B38]">
                        <Icon className="size-4 text-[#1746D1]" aria-hidden="true" />
                        <span>{pt.title}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#475467]">{pt.copy}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Parent Phone Frame */}
            <div className="flex justify-center lg:col-span-6">
              <div className="w-full max-w-md rounded-3xl border border-[#081B38] bg-[#081B38] p-3 shadow-xl">
                <div className="overflow-hidden rounded-[20px] bg-[#FFFFFF]">
                  {/* School Branded Mobile Header */}
                  <div className="space-y-3 bg-[#1746D1] px-5 py-4 text-white">
                    <div className="flex items-center justify-between text-xs text-white/85">
                      <span className="font-semibold">Arclivo Model School · Parent App</span>
                      <Smartphone className="size-4" aria-hidden="true" />
                    </div>
                    <div
                      className="flex gap-2"
                      role="tablist"
                      aria-label="Switch fictional sibling"
                    >
                      {fictionalChildren.map((child, idx) => {
                        const active = idx === childIdx;
                        return (
                          <button
                            key={child.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setChildIdx(idx)}
                            className={cn(
                              "flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                              active
                                ? "bg-white text-[#081B38]"
                                : "bg-white/15 text-white hover:bg-white/25",
                            )}
                          >
                            {child.name.split(" ")[0]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <PlateSwitchPanel switchKey={activeChild.id} className="space-y-3.5 p-5 text-xs">
                    <div className="border-b border-[#E4E7EC] pb-3">
                      <p className="text-base font-bold text-[#081B38]">{activeChild.name}</p>
                      <p className="text-[#475467]">{activeChild.grade}</p>
                    </div>

                    {[
                      { label: "Today’s Attendance", value: activeChild.attendanceToday },
                      { label: "Homework", value: activeChild.homeworkDue },
                      { label: "Examination Update", value: activeChild.latestResult },
                      { label: "School Transport", value: activeChild.busInfo },
                      { label: "Fee Account", value: activeChild.feeStatus },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3"
                      >
                        <span className="text-[11px] font-semibold tracking-wide text-[#1746D1] uppercase">
                          {item.label}
                        </span>
                        <p className="mt-0.5 font-medium text-[#101828]">{item.value}</p>
                      </div>
                    ))}

                    <div className="flex items-start gap-2.5 rounded-xl bg-[#EFF5FF] p-3 text-[#081B38]">
                      <Bell className="mt-0.5 size-4 shrink-0 text-[#1746D1]" aria-hidden="true" />
                      <p className="leading-relaxed">{activeChild.latestNotice}</p>
                    </div>
                  </PlateSwitchPanel>
                </div>
              </div>
            </div>
          </div>
        </section>

        <ProductFaqSection
          heading="Questions parents commonly ask"
          items={[
            {
              question: "How do parents install the school mobile experience?",
              answer:
                "Schools share their dedicated download link on the school website—supporting Android installation packages and Safari Home Screen web access on iPhone without hunting through public app stores.",
            },
            {
              question: "How are external notifications like SMS or WhatsApp handled?",
              answer:
                "All circulars, homework notices, and fee receipts are immediately visible inside the Parent Portal and school web/mobile workspace. SMS, email, and WhatsApp channels depend on credentials configured by your school.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="School Community"
          heading="See related student and school resources"
          items={[
            {
              category: "Students",
              title: "For Students",
              summary: "Timetable, study materials, homework downloads, and exam progress.",
              href: "/solutions/students",
            },
            {
              category: "Mobile",
              title: "Mobile Experience",
              summary: "Explore school-branded Android APK configuration and iPhone Safari PWA.",
              href: "/products/mobile-app",
            },
            {
              category: "Communication",
              title: "School Notices",
              summary: "How circulars and guardian announcements stay organized.",
              href: "/products/communication",
            },
          ]}
        />
      </div>
      <PageClose
        page="Parents"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref="/products/mobile-app"
        secondaryLabel="Parent app"
      />
    </main>
  );
}
