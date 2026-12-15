"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";
import { editorialPhotos } from "../content/editorial-photos";
import { roleExperiences, type RoleExperienceEntry } from "../content/roles-automation-data";
import { EditorialReveal, PlateSwitchPanel, STUDIO_EASE } from "../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../shared/EditorialImage";

const rolePhotoMap: Record<RoleExperienceEntry["id"], keyof typeof editorialPhotos> = {
  leadership: "principal-evening-review",
  teachers: "school-teacher-team",
  students: "student-evening-study",
  parents: "parent-school-connection",
  staff: "school-administration-office",
};

export function Section08RoleShowcase() {
  const [selectedRoleId, setSelectedRoleId] =
    useState<RoleExperienceEntry["id"]>("leadership");

  const activeRole =
    roleExperiences.find((item) => item.id === selectedRoleId) ?? roleExperiences[0]!;
  const activeRolePhoto = editorialPhotos[rolePhotoMap[activeRole.id]];

  return (
    <section
      id="roles"
      aria-labelledby="roles-heading"
      className="border-b border-[#DCDCD5] bg-[#F5F3EE]"
    >
      <div className="marketing-container py-20 lg:py-28">
        <EditorialReveal className="grid gap-10 lg:grid-cols-12 lg:items-end mb-12">
          <div className="lg:col-span-7 space-y-3">
            <span className="marketing-eyebrow">
              08 / DESIGNED FOR EVERY ROLE ON CAMPUS
            </span>
            <h2 id="roles-heading" className="marketing-section-h2 text-[#161B22]">
              One institution, five purpose-built daily seats.
            </h2>
          </div>
          <p className="lg:col-span-5 marketing-lead">
            One multi-role member—such as an educator who is also a parent at another branch—switches workspaces cleanly without ever bleeding permissions across roles or schools.
          </p>
        </EditorialReveal>

        {/* Role Selector Strip */}
        <div
          role="tablist"
          aria-label="Campus role selector"
          className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
        >
          {roleExperiences.map((role) => {
            const active = role.id === selectedRoleId;
            return (
              <button
                key={role.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedRoleId(role.id)}
                className={cn(
                  "relative flex flex-col items-start rounded-[3px] border p-4 text-left transition-colors cursor-pointer",
                  active
                    ? "border-[#161B22] bg-[#161B22] text-white shadow-xs"
                    : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#3156D8]",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="role-active-tab"
                    transition={{ duration: 0.24, ease: STUDIO_EASE }}
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[3px] bg-[#3156D8]"
                  />
                ) : null}
                <span
                  className={cn(
                    "font-mono text-[11px] font-semibold",
                    active ? "text-[#FFCB70]" : "text-[#3156D8]",
                  )}
                >
                  {role.number}
                </span>
                <span className="mt-1 marketing-font-display text-base font-semibold">
                  {role.roleTitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Role Editorial Panel */}
        <div
          role="tabpanel"
          aria-label={`${activeRole.roleTitle} workspace summary`}
          className="mt-6 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 shadow-xs lg:p-10"
        >
          <PlateSwitchPanel
            switchKey={activeRole.id}
            className="grid gap-8 lg:grid-cols-12 lg:items-center"
          >
            <div className="space-y-5 lg:col-span-6">
              <div className="space-y-3">
                <span className="font-mono text-xs font-medium text-[#3156D8]">
                  {activeRole.portalPathLabel}
                </span>
                <h3 className="marketing-h3 text-[#161B22]">{activeRole.headline}</h3>
                <p className="text-base leading-relaxed text-[#565D69]">{activeRole.summary}</p>
              </div>

              <div className="space-y-3 border-t border-[#DCDCD5] pt-5">
                <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#565D69] uppercase">
                  Primary Responsibilities Covered
                </p>
                <ul className="space-y-2.5">
                  {activeRole.dailyOutcomes.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-sm text-[#161B22]">
                      <span className="mt-1.5 size-1.5 shrink-0 bg-[#3156D8]" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <Link
                  href={marketingRoutes.login}
                  className="inline-flex h-10 items-center gap-2 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2746B9]"
                >
                  <span>Open Portal Sign In</span>
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href={marketingRoutes.sections.infrastructure}
                  className="text-xs font-semibold text-[#161B22] underline underline-offset-4 hover:text-[#3156D8]"
                >
                  Inspect RBAC Policy Model
                </Link>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-6">
              <EditorialImage
                photo={activeRolePhoto}
                sizes={editorialImageSizes.half}
                transition
                className="aspect-[16/10] w-full"
              />

              <div className="flex items-start gap-3 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-4">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#3156D8]" aria-hidden="true" />
                <div className="text-xs leading-relaxed text-[#565D69]">
                  <span className="block font-semibold text-[#161B22]">Server Access Boundary</span>
                  {activeRole.accessBoundary}
                </div>
              </div>
            </div>
          </PlateSwitchPanel>
        </div>
      </div>
    </section>
  );
}
