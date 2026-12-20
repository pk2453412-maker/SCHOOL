"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { Bell, ChevronRight, LogOut, ShieldCheck } from "lucide-react";
import { ParentPageHeader, ParentSection, useParentT } from "../ParentPrimitives";

export function ParentSettingsView({ userEmail }: { userEmail: string }) {
  const { t, language, setLanguage } = useParentT();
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
      <ParentPageHeader
        title={t("Settings")}
        subtitle="Personal appearance, language, notification, and account security preferences."
      />

      <ParentSection title={t("Appearance")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">Theme</p>
            <p className="text-xs text-muted-foreground">
              Choose how the Parent Portal appears on this device.
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Portal color theme"
            className="inline-flex rounded-md border border-border bg-background p-0.5"
          >
            {themes.map((opt) => {
              const active = (theme ?? "system") === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setTheme(opt.key)}
                  className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </ParentSection>

      <ParentSection title={t("Language")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">Display Language</p>
            <p className="text-xs text-muted-foreground">
              Switch labels between English and Hindi across the portal.
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Portal language"
            className="inline-flex rounded-md border border-border bg-background p-0.5"
          >
            {languages.map((opt) => {
              const active = language === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setLanguage(opt.key)}
                  className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </ParentSection>

      <ParentSection title="Preferences & Security">
        <ul className="divide-y divide-border">
          <li>
            <Link
              href="/portal/account/preferences/notifications"
              className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm hover:text-primary"
            >
              <span className="flex items-center gap-2.5 font-medium text-foreground">
                <Bell className="size-4 text-primary" aria-hidden="true" />
                Notification preferences
              </span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link
              href="/portal/account/security"
              className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm hover:text-primary"
            >
              <span className="flex items-center gap-2.5 font-medium text-foreground">
                <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
                Account security & active sessions
              </span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        </ul>
      </ParentSection>

      <ParentSection title="Session">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">Signed in as</p>
            <p className="break-all text-xs text-muted-foreground">{userEmail || "Guardian account"}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--destructive)]/30 bg-card px-3.5 text-xs font-medium text-[var(--destructive)] hover:bg-[var(--destructive)]/10"
          >
            <LogOut className="size-3.5" aria-hidden="true" />
            {t("Sign out")}
          </button>
        </div>
      </ParentSection>
    </div>
  );
}
