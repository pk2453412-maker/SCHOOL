"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Bell,
  ChevronRight,
  LogOut,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import {
  StudentPageHeader,
  StudentSection,
  useStudentT,
} from "../StudentPrimitives";

export function StudentSettingsView({
  studentEmail,
}: {
  studentEmail: string;
}) {
  const { t, language, setLanguage } = useStudentT();
  const { theme, setTheme } = useTheme();

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  };

  const themes = [
    { key: "system", label: t("System") },
    { key: "light", label: t("Light") },
    { key: "dark", label: t("Dark") },
  ] as const;

  const languages = [
    { key: "en", label: "English" },
    { key: "hi", label: "हिंदी" },
  ] as const;

  return (
    <div className="max-w-3xl space-y-5">
      <StudentPageHeader
        title={t("Settings")}
        subtitle="Manage your personal appearance, language, notification, and account security preferences."
      />

      <StudentSection title={t("Appearance")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">Theme</p>
            <p className="text-xs text-muted-foreground">
              Choose how the Student Portal looks on this device.
            </p>
          </div>
          <div role="radiogroup" aria-label="Portal color theme" className="inline-flex rounded-md border border-border bg-background p-0.5">
            {themes.map((item) => {
              const active = (theme ?? "system") === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setTheme(item.key)}
                  className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </StudentSection>

      <StudentSection title="Preferences">
        <div className="divide-y divide-border">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5">
            <div>
              <p className="text-sm font-medium text-foreground">{t("Language")}</p>
              <p className="text-xs text-muted-foreground">
                Interface language for navigation and labels.
              </p>
            </div>
            <div role="radiogroup" aria-label="Portal language" className="inline-flex rounded-md border border-border bg-background p-0.5">
              {languages.map((item) => {
                const active = language === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setLanguage(item.key)}
                    className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Link
            href="/portal/account/preferences/notifications"
            className="flex items-center justify-between gap-3 pt-3.5 text-sm hover:opacity-85"
          >
            <div className="flex items-center gap-3">
              <Bell className="size-4 text-muted-foreground" aria-hidden="true" />
              <div>
                <p className="font-medium text-foreground">Notification preferences</p>
                <p className="text-xs text-muted-foreground">
                  Choose which school alerts and academic updates you receive.
                </p>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          </Link>
        </div>
      </StudentSection>

      <StudentSection title={t("Account")}>
        <div className="divide-y divide-border">
          <Link
            href="/portal/account/security"
            className="flex items-center justify-between gap-3 pb-3.5 text-sm hover:opacity-85"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" />
              <div>
                <p className="font-medium text-foreground">Security & active sessions</p>
                <p className="text-xs text-muted-foreground">
                  {studentEmail ? `Signed in as ${studentEmail}` : "Manage sign-in security and active devices."}
                </p>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          </Link>

          <Link
            href="/portal/account/requests"
            className="flex items-center justify-between gap-3 py-3.5 text-sm hover:opacity-85"
          >
            <div className="flex items-center gap-3">
              <MessageSquareText className="size-4 text-muted-foreground" aria-hidden="true" />
              <div>
                <p className="font-medium text-foreground">Request profile correction</p>
                <p className="text-xs text-muted-foreground">
                  Official enrollment fields can only be updated by your school office.
                </p>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          </Link>

          <div className="pt-3.5">
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-9 items-center gap-2 rounded-md border border-[var(--destructive)]/30 bg-[var(--destructive)]/5 px-3.5 text-xs font-medium text-[var(--destructive)] hover:bg-[var(--destructive)]/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <LogOut className="size-4" aria-hidden="true" />
              {t("Sign out")}
            </button>
          </div>
        </div>
      </StudentSection>
    </div>
  );
}
