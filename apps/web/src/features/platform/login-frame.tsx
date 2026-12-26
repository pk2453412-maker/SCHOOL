import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CircleHelp } from "lucide-react";
import type { ReactNode } from "react";
import { marketingFonts } from "@/features/marketing/styles/fonts";
import s from "./login.module.css";

const accounts = {
  school: {
    name: "School",
    href: "/login",
    photo: "homepage/school-morning-arrival",
    line: "Your school,",
    accent: "connected.",
  },
  admin: {
    name: "Company Admin",
    href: "/admin-login",
    photo: "homepage/principal-evening-review",
    line: "The view across",
    accent: "every campus.",
  },
  partner: {
    name: "Sales Partner",
    href: "/partner/sign-in",
    photo: "campus/campus-network-modern",
    line: "Growing together,",
    accent: "school by school.",
  },
};

export type LoginMode = keyof typeof accounts;

export function LoginFrame({
  mode,
  children,
  showAccounts,
}: {
  mode: LoginMode;
  children: ReactNode;
  showAccounts: boolean;
}) {
  const account = accounts[mode];
  return (
    <main className={marketingFonts + " " + s.page}>
      <section className={s.panel}>
        <header className={s.header}>
          <Link href="/" aria-label="Arclivo School Cloud home">
            <Image
              src="/marketing/brand/arclivo-wordmark-light.svg"
              alt="Arclivo School Cloud"
              width={146}
              height={42}
              preload
            />
          </Link>
          <Link href="/help" className={s.help}>
            <CircleHelp size={17} aria-hidden />
            Help centre
          </Link>
        </header>
        <div className={s.body}>
          {children}
          {showAccounts && (
            <nav aria-label="Other sign-ins" className={s.accounts}>
              {Object.entries(accounts)
                .filter(([key]) => key !== mode)
                .map(([key, option]) => (
                  <Link key={key} href={option.href} prefetch={false}>
                    {option.name} <ArrowUpRight size={15} aria-hidden />
                  </Link>
                ))}
            </nav>
          )}
        </div>
        <footer className={s.footer}>
          <Link href="/">Arclivo School Cloud</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </footer>
      </section>
      <div className={s.scene} aria-hidden="true">
        <div className={s.photo}>
          <Image
            src={"/marketing/images/" + account.photo + ".webp"}
            alt=""
            fill
            sizes="(max-width: 850px) 1px, 50vw"
          />
          <div className={s.caption}>
            <span>Arclivo School Cloud</span>
            <p>
              {account.line}
              <br />
              <em>{account.accent}</em>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
