"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  School,
  UserRound,
} from "lucide-react";
import { mobilePortalQuery } from "@/features/navigation/mobile-portal-entry";
import { LoginFrame, type LoginMode } from "./login-frame";
import s from "./login.module.css";

type Stage = "login" | "verify" | "recover" | "reset";
type Props = {
  mode: LoginMode;
  destination?: string;
  initialSchoolCode?: string;
  verifiedSupport?: boolean;
  selection?: Parameters<typeof mobilePortalQuery>[0] | null;
};

const actions = {
  login: "Sign in",
  verify: "Verify",
  recover: "Request recovery",
  reset: "Update password",
};
const headings = {
  school: "Welcome back",
  admin: "Admin sign in",
  partner: "Sales Partner sign in",
};

const subscribeHydration = () => () => {};

export function PlatformLogin({
  mode,
  destination = "/partner/dashboard",
  initialSchoolCode = "",
  verifiedSupport = false,
  selection,
}: Props) {
  const [stage, setStage] = useState<Stage>("login");
  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const [school, setSchool] = useState(mode === "school");
  const [schoolCode, setSchoolCode] = useState(initialSchoolCode);
  const [identifier, setIdentifier] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function changeStage(next: Stage) {
    setStage(next);
    setVisible(false);
    setError("");
    setNotice("");
    if (next !== "verify") setChallengeToken("");
  }

  function signInDestination(isSchool: boolean) {
    if (mode === "partner") return destination;
    if (!isSchool) return "/admin";
    return selection && selection.schoolCode === schoolCode.trim().toUpperCase()
      ? "/school-portal?" + mobilePortalQuery(selection)
      : "/portal";
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (school && stage === "recover")) return;
    const form = new FormData(event.currentTarget);
    const field = (key: string) => String(form.get(key) ?? "");
    // Email copy/paste can include spaces and invisible formatting marks.
    const code = field("code").replace(/[\s\u200B-\u200F\u2060]/g, "");
    if (stage === "verify" && !/^(?:[0-9]{6}|[A-Za-z0-9]{8,10})$/.test(code)) {
      setError("Enter a 6-digit code or a recovery code with 8 to 10 letters or numbers.");
      event.currentTarget.querySelector<HTMLInputElement>('input[name="code"]')?.focus();
      return;
    }
    const request = {
      login: [
        "/api/auth/login",
        {
          context: school ? "school" : "platform",
          schoolCode: school ? schoolCode.trim() : undefined,
          identifier: field("identifier").trim(),
          password: field("password"),
          deviceType: "WEB",
        },
      ],
      verify: ["/api/auth/two-factor", { challengeToken, code }],
      recover: [
        "/api/auth/recovery/request",
        { email: field("email").trim(), context: "platform" },
      ],
      reset: [
        "/api/auth/recovery/confirm",
        { token: field("token").trim(), newPassword: field("password") },
      ],
    } as const;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30_000);
    const unavailable = process.env.NODE_ENV === "development" && mode === "admin"
      ? "Sign-in service unavailable. Check that PostgreSQL and Redis are running in Docker Desktop, then try again."
      : "The sign-in service is unavailable. Please try again shortly.";
    setVisible(false);
    setPending(true);
    setNotice("");
    setError("");
    try {
      const [url, body] = request[stage];
      const response = await fetch(url, {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.status === 503) {
        setError(unavailable);
        return;
      }
      const result = await response.json();
      if (
        stage === "login" &&
        result.requiresTwoFactor &&
        typeof result.challengeToken === "string"
      ) {
        setChallengeToken(result.challengeToken);
        setEmailCodeSent(result.emailCodeSent === true);
        changeStage("verify");
      } else if (!response.ok) {
        if (response.status === 429)
          setError("Too many attempts. Wait a few minutes and try again.");
        else if (response.status === 401 && stage === "login")
          setError(
            school
              ? "Check your school code, username or email, and password."
              : "Check your email and password.",
          );
        else if (response.status === 401 && stage === "verify")
          setError("The code is incorrect or expired. Check the code or sign in again for a new one.");
        else
          setError(
            typeof result.error === "string"
              ? result.error
              : "Unable to complete the request. Please try again.",
          );
      } else if (stage === "recover") {
        changeStage("reset");
        setNotice(
          "If your account is eligible, a recovery code will arrive at your verified email.",
        );
      } else if (stage === "reset") {
        changeStage("login");
        setNotice("Password updated. Sign in with your new password.");
      } else {
        if (verifiedSupport && school) {
          window.location.reload();
          return;
        }
        window.location.assign(
          signInDestination(stage === "verify" ? Boolean(result.session?.schoolId) : school),
        );
      }
    } catch {
      setError(controller.signal.aborted
        ? "The request took longer than 30 seconds. Check your connection and try again."
        : unavailable);
    } finally {
      window.clearTimeout(timeout);
      setPending(false);
    }
  }

  const titles = {
    login: headings[mode],
    verify: "Verify your identity",
    recover: "Forgot password?",
    reset: "Reset your password",
  };
  const hints = {
    login:
      mode === "school"
        ? "Choose your account to sign in."
        : mode === "admin"
          ? "Use your Arclivo administrator account."
          : "Use the work email linked to your partner account.",
    verify: emailCodeSent
      ? "Enter the latest code from your email within 5 minutes. You can also use your authenticator app or a recovery code."
      : "Enter your authenticator code or a recovery code.",
    recover: school
      ? "Contact your school office to reset your password, or use a recovery code you already have."
      : "Enter your work email to request a recovery code.",
    reset: "Use your recovery code and choose a new password of at least 12 characters.",
  };
  const passwordId = mode === "school" ? "password" : "work-password";
  const emailId = mode === "school" ? "identifier" : "work-email";
  const verifyId = mode === "school" ? "totpCode" : "verification-code";
  const schoolHelp = stage === "recover" && school;

  if (verifiedSupport && !hydrated) return <p role="status" className="p-6">Opening school sign-in…</p>;

  return (
    <LoginFrame mode={mode} showAccounts={stage === "login" && !verifiedSupport}>
      <div aria-live="polite" className={s.intro}>
        <h1>{titles[stage]}</h1>
        <p>{hints[stage]}</p>
      </div>
      <form key={stage} method="post" onSubmit={submit} className={s.form} aria-busy={pending}>
        {stage === "login" && mode === "school" && !verifiedSupport && (
          <fieldset className={s.switcher} disabled={pending}>
            <legend className="sr-only">Sign in as</legend>
            {(["school", "platform"] as const).map((context) => {
              const isSchool = context === "school";
              const Icon = isSchool ? School : Building2;
              return (
                <label key={context}>
                  <input
                    type="radio"
                    name="context"
                    value={context}
                    checked={school === isSchool}
                    onChange={() => {
                      setSchool(isSchool);
                      setIdentifier("");
                      changeStage("login");
                    }}
                  />
                  <span>
                    <Icon aria-hidden size={17} />
                    {isSchool ? "School" : "Platform"}
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}
        {stage === "login" && school && (
          <div>
            <label htmlFor="schoolCode">School code</label>
            <div className={s.control}>
              <School size={18} aria-hidden />
              <input
                id="schoolCode"
                name="schoolCode"
                autoComplete="organization"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="Enter your school code"
                required
                pattern=".*\S.*"
                title="Enter the code provided by your school"
                maxLength={32}
                readOnly={pending}
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value)}
              />
            </div>
          </div>
        )}
        {(stage === "login" || (stage === "recover" && !school)) && (
          <div>
            <label htmlFor={emailId}>
              {school ? "Username or email" : mode === "school" ? "Platform email" : "Work email"}
            </label>
            <div className={s.control}>
              {school ? <UserRound size={18} aria-hidden /> : <Mail size={18} aria-hidden />}
              <input
                id={emailId}
                type={school ? "text" : "email"}
                name={stage === "login" ? "identifier" : "email"}
                autoComplete="username"
                spellCheck={false}
                autoCapitalize="none"
                required
                pattern=".*\S.*"
                title={school ? "Enter your username or email" : "Enter your work email"}
                maxLength={254}
                placeholder={school ? "Enter your username or email" : "name@example.com"}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                readOnly={pending}
              />
            </div>
          </div>
        )}
        {stage === "verify" && (
          <div>
            <label htmlFor={verifyId}>Verification code</label>
            <div className={s.control}>
              <KeyRound size={18} aria-hidden />
              <input
                id={verifyId}
                autoFocus
                readOnly={pending}
                name="code"
                autoComplete="one-time-code"
                required
                autoCapitalize="none"
                spellCheck={false}
                onChange={() => setError("")}
                placeholder="Enter your code"
              />
            </div>
          </div>
        )}
        {stage === "reset" && (
          <div>
            <label htmlFor="recovery-token">Recovery code</label>
            <div className={s.control}>
              <KeyRound size={18} aria-hidden />
              <input
                id="recovery-token"
                autoFocus
                readOnly={pending}
                name="token"
                required
                minLength={32}
                maxLength={256}
                autoComplete="one-time-code"
                spellCheck={false}
                placeholder="Paste your recovery code"
              />
            </div>
          </div>
        )}
        {(stage === "login" || stage === "reset") && (
          <div>
            <div className={s.labelRow}>
              <label htmlFor={passwordId}>{stage === "reset" ? "New password" : "Password"}</label>
              {stage === "login" && (
                <button type="button" disabled={pending} onClick={() => changeStage("recover")}>
                  Forgot password?
                </button>
              )}
            </div>
            <div className={s.control}>
              <LockKeyhole size={18} aria-hidden />
              <input
                key={String(school)}
                id={passwordId}
                readOnly={pending}
                name="password"
                type={visible ? "text" : "password"}
                autoComplete={stage === "reset" ? "new-password" : "current-password"}
                required
                minLength={stage === "reset" ? 12 : 8}
                maxLength={1024}
                placeholder={stage === "reset" ? "At least 12 characters" : "Enter your password"}
              />
              <button
                type="button"
                disabled={pending}
                onClick={() => setVisible(!visible)}
                aria-label={visible ? "Hide password" : "Show password"}
              >
                {visible ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
              </button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className={s.notice}>
            {notice}
          </p>
        )}
        {schoolHelp ? (
          <Link className={s.submit} href="/help/account-invitation-and-password-recovery">
            School account help <ArrowRight size={18} aria-hidden />
          </Link>
        ) : (
          <button type="submit" disabled={pending} className={s.submit}>
            <span aria-live="polite">{pending ? (stage === "login" ? "Signing in…" : "Please wait…") : actions[stage]}</span>
            {pending ? (
              <LoaderCircle className={s.spinner} size={18} aria-hidden />
            ) : (
              <ArrowRight size={18} aria-hidden />
            )}
          </button>
        )}
        {stage !== "login" && (
          <div className={s.back}>
            <button type="button" disabled={pending} onClick={() => changeStage("login")}>
              <ArrowLeft size={16} aria-hidden />
              Back to sign in
            </button>
            {stage === "recover" && (
              <button type="button" disabled={pending} onClick={() => changeStage("reset")}>
                I have a recovery code
              </button>
            )}
            {stage === "reset" && !school && (
              <button type="button" disabled={pending} onClick={() => changeStage("recover")}>
                Request a new code
              </button>
            )}
          </div>
        )}
      </form>
    </LoginFrame>
  );
}
