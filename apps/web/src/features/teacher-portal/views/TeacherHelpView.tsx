"use client";

import Link from "next/link";
import { BookOpen, ChevronRight, GraduationCap, LifeBuoy, Settings } from "lucide-react";
import { TeacherPageHeader, useTeacherT } from "../TeacherPrimitives";

export function TeacherHelpView({ canViewTickets }: { canViewTickets: boolean }) {
  const { t, language } = useTeacherT();
  const hi = language === "hi";
  const links = [
    {
      href: "/portal/teacher/classes",
      title: t("My Classes"),
      Icon: GraduationCap,
      body: hi
        ? "कक्षा नहीं दिख रही है? शाखा और सत्र जाँचें। फिर विद्यालय से अपना विषय और सेक्शन सत्यापित कराएँ।"
        : "Missing a class? Check the branch and session, then ask your school to confirm your section and subject.",
    },
    {
      href: "/portal/account/preferences",
      title: t("Settings"),
      Icon: Settings,
      body: hi
        ? "अपने खाते और सूचनाओं की सेटिंग जाँचें।"
        : "Review your account and notification preferences.",
    },
    ...(canViewTickets
      ? [
          {
            href: "/portal/support",
            title: hi ? "सहायता अनुरोध" : "Support tickets",
            Icon: LifeBuoy,
            body: hi
              ? "अपने विद्यालय के सहायता अनुरोध देखें।"
              : "Track the support requests available to your account.",
          },
        ]
      : []),
    {
      href: "/help",
      title: hi ? "सहायता केंद्र" : "Help centre",
      Icon: BookOpen,
      body: hi
        ? "गाइड पढ़ें। सहायता माँगते समय पासवर्ड या छात्र की निजी जानकारी साझा न करें।"
        : "Browse guides. Keep passwords and student details out of support requests.",
    },
  ];
  return (
    <div className="space-y-5">
      <TeacherPageHeader title={t("Help & Support")} />
      <section data-slot="surface" className="divide-border divide-y">
        {links.map(({ href, title, body, Icon }) => (
          <Link
            key={href}
            href={href}
            className="hover:bg-muted focus-visible:ring-ring flex items-center gap-3 p-4 focus-visible:ring-2"
          >
            <Icon aria-hidden className="text-primary size-5 shrink-0" />
            <span className="flex-1">
              <strong className="text-sm">{title}</strong>
              <span className="text-muted-foreground mt-1 block text-sm">{body}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0" />
          </Link>
        ))}
      </section>
    </div>
  );
}
