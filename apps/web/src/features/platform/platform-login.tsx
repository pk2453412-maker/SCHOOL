"use client";

import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Button, Input, Label } from "@arclivo/ui";
import { useState, type FormEvent } from "react";

export function PlatformLogin({ mode, destination = "/partner/dashboard" }: { mode: "admin" | "partner"; destination?: string }) {
  const [stage, setStage] = useState<"login" | "verify" | "recover" | "reset">("login");
  const [challengeToken, setChallengeToken] = useState("");
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function switchStage(next: typeof stage) {
    setError("");
    setNotice("");
    setShowPassword(false);
    setStage(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const field = (key: string) => String(form.get(key) ?? "");
    const request = {
      login: ["/api/auth/login", { context: "platform", identifier: field("email").trim(), password: field("password"), deviceType: "WEB" }],
      verify: ["/api/auth/two-factor", { challengeToken, code: field("code").trim() }],
      recover: ["/api/auth/recovery/request", { email: field("email").trim(), context: "platform" }],
      reset: ["/api/auth/recovery/confirm", { token: field("token").trim(), newPassword: field("password") }],
    } as const;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const [url, body] = request[stage];
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (stage === "login" && result.requiresTwoFactor && typeof result.challengeToken === "string") {
        setChallengeToken(result.challengeToken);
        setEmailCodeSent(result.emailCodeSent === true);
        switchStage("verify");
      } else if (!response.ok) {
        setError(typeof result.error === "string" ? result.error : "Unable to complete the request.");
      } else if (stage === "recover") {
        setNotice("If the account can be recovered, a recovery code will be sent to its verified email.");
      } else if (stage === "reset") {
        switchStage("login");
        setNotice("Password updated. Sign in with your new password.");
      } else {
        window.location.assign(mode === "admin" ? "/admin" : destination);
      }
    } catch {
      setError("The authentication service is unavailable. Please try again.");
    } finally {
      setPending(false);
    }
  }

  const title = stage === "verify" ? "Verify your identity" : stage === "recover" ? "Recover your account" :
    stage === "reset" ? "Reset your password" : mode === "admin" ? "Admin sign in" : "Sales Partner sign in";
  return (
    <main className="grid min-h-dvh place-items-center bg-white px-5 py-12 text-slate-900 [color-scheme:light]">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-3 font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/arclivo.svg" width={40} height={40} alt="" />
          Arclivo School Cloud
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
          <form key={stage} className="space-y-4" onSubmit={submit}>
            {(stage === "login" || stage === "recover") && <div className="space-y-2">
              <Label className="text-slate-900" htmlFor="work-email">Work email</Label>
              <Input className="border-slate-300 bg-white text-slate-900" id="work-email" name="email" type="email" autoComplete="username" required maxLength={254} />
            </div>}
            {stage === "verify" && <div className="space-y-3">
              <p className="flex items-start gap-2 text-sm text-slate-600"><ShieldCheck size={18} className="shrink-0 text-blue-700" />{emailCodeSent ? "Use your email, authenticator, or recovery code." : "Use your authenticator or recovery code."}</p>
              <Label className="text-slate-900" htmlFor="verification-code">Verification code</Label>
              <Input className="border-slate-300 bg-white text-slate-900" id="verification-code" name="code" autoComplete="one-time-code" required minLength={6} maxLength={10} />
            </div>}
            {stage === "reset" && <div className="space-y-2">
              <Label className="text-slate-900" htmlFor="recovery-token">Recovery token</Label>
              <Input className="border-slate-300 bg-white text-slate-900" id="recovery-token" name="token" required minLength={32} maxLength={256} />
            </div>}
            {(stage === "login" || stage === "reset") && <div className="space-y-2">
              <Label className="text-slate-900" htmlFor="work-password">{stage === "reset" ? "New password" : "Password"}</Label>
              <div className="relative">
                <Input className="border-slate-300 bg-white pr-12 text-slate-900" id="work-password" name="password" type={showPassword ? "text" : "password"} autoComplete={stage === "reset" ? "new-password" : "current-password"} required minLength={stage === "reset" ? 12 : 8} maxLength={1024} />
                <button type="button" className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-slate-600 focus-visible:outline-blue-700" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
            </div>}
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
            <Button className="bg-blue-700 text-white hover:bg-blue-800" type="submit" fullWidth loading={pending}>
              {stage === "verify" ? "Verify" : stage === "recover" ? "Request recovery" : stage === "reset" ? "Update password" : "Sign in"}
            </Button>
            <div className="flex flex-wrap justify-between gap-3 text-sm font-medium text-blue-700">
              {stage === "login" ? <button type="button" onClick={() => switchStage("recover")}>Forgot password?</button> :
                <button type="button" disabled={pending} onClick={() => switchStage("login")}>Back to sign in</button>}
              {stage === "recover" && <button type="button" disabled={pending} onClick={() => switchStage("reset")}>I have a recovery token</button>}
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
