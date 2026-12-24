"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Blocks, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { use, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@arclivo/ui";
import { readMobilePortalSelection, mobilePortalQuery } from "@/features/navigation/mobile-portal-entry";

const loginSchema = z
  .object({
    context: z.enum(["platform", "school"]),
    schoolCode: z.string().trim().max(32).optional(),
    identifier: z.string().trim().min(1).max(254),
    password: z.string().min(8).max(1024),
  })
  .strict();

type LoginInput = z.infer<typeof loginSchema>;

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ schoolCode?: string | string[]; portalModule?: string | string[] }>;
}) {
  const { schoolCode, portalModule } = use(searchParams);
  const selection = readMobilePortalSelection(schoolCode, portalModule);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      context: "school",
      schoolCode: typeof schoolCode === "string" && /^[a-z0-9][a-z0-9_-]{0,31}$/i.test(schoolCode) ? schoolCode : "",
      identifier: "",
      password: "",
    },
  });

  function schoolDestination(signedInSchoolCode?: string) {
    return selection && selection.schoolCode === signedInSchoolCode?.trim().toUpperCase()
      ? `/school-portal?${mobilePortalQuery(selection)}`
      : "/portal";
  }

  async function submit(values: LoginInput) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          schoolCode: values.context === "school" ? values.schoolCode || undefined : undefined,
          deviceType: "WEB",
        }),
      });
      const body = await response.json();
      if (body.requiresTwoFactor) {
        setChallengeToken(body.challengeToken);
        setEmailCodeSent(body.emailCodeSent === true);
        return;
      }
      if (!response.ok) {
        setError(body.error ?? "Sign-in is unavailable");
        return;
      }
      window.location.assign(values.context === "platform" ? "/admin" : schoolDestination(values.schoolCode));
    } catch {
      setError("Sign-in is unavailable");
    } finally {
      setLoading(false);
    }
  }

  async function submitTwoFactor(code: string) {
    if (!challengeToken) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/two-factor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken, code }),
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.error ?? "Verification failed");
        return;
      }
      window.location.assign(body.session?.schoolId ? schoolDestination(form.getValues("schoolCode")) : "/admin");
    } catch {
      setError("Two-factor verification is unavailable");
    } finally {
      setLoading(false);
    }
  }

  const context = form.watch("context");

  return (
    <main className="min-h-screen bg-muted/30 px-5 py-10 sm:grid sm:place-items-center">
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <div className="mb-2 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Blocks aria-hidden="true" size={20} />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">Arclivo School Cloud</p>
              <CardTitle className="text-xl">Secure sign in</CardTitle>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {challengeToken ? (
            <TwoFactorForm
              loading={loading}
              error={error}
              emailCodeSent={emailCodeSent}
              onSubmit={submitTwoFactor}
              onCancel={() => {
                setChallengeToken(null);
                setEmailCodeSent(false);
                setError(null);
              }}
            />
          ) : (
            <form className="space-y-5" onSubmit={form.handleSubmit(submit)} noValidate>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Sign in as</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(["school", "platform"] as const).map((option) => (
                    <label
                      key={option}
                      className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"
                    >
                      <input
                        type="radio"
                        value={option}
                        checked={context === option}
                        onChange={() => form.setValue("context", option)}
                      />
                      {option === "school" ? "School" : "Platform"}
                    </label>
                  ))}
                </div>
              </fieldset>

              {context === "school" && (
                <div className="space-y-2">
                  <Label htmlFor="schoolCode">School code</Label>
                  <Input
                    id="schoolCode"
                    autoComplete="organization"
                    placeholder="SUNRISE-DEMO"
                    {...form.register("schoolCode")}
                  />
                  {form.formState.errors.schoolCode && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.schoolCode.message}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="identifier">
                  {context === "school" ? "Username or email" : "Platform email"}
                </Label>
                <Input
                  id="identifier"
                  autoComplete={context === "school" ? "username" : "email"}
                  placeholder={context === "school" ? "admission or username" : "name@example.com"}
                  {...form.register("identifier")}
                />
                {form.formState.errors.identifier && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.identifier.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  {...form.register("password")}
                />
                {form.formState.errors.password && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              {error && (
                <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}

              <Button type="submit" fullWidth loading={loading} loadingLabel="Signing in">
                Sign in
              </Button>
            </form>
          )}
          <div className="mt-5 flex justify-between gap-3 text-xs text-primary">
            <Link href="/admin-login">Company Admin</Link>
            <Link href="/partner-login">Sales Partner</Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

function TwoFactorForm({
  loading,
  error,
  emailCodeSent,
  onSubmit,
  onCancel,
}: {
  loading: boolean;
  error: string | null;
  emailCodeSent: boolean;
  onSubmit: (code: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [code, setCode] = useState("");
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit(code);
      }}
    >
      <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
        <ShieldCheck className="mt-0.5 text-primary" size={20} aria-hidden="true" />
        <p className="text-sm leading-6 text-muted-foreground">
          {emailCodeSent
            ? "Enter your authenticator code, recovery code, or the code sent to your email."
            : "Enter a six-digit authenticator code or a recovery code."}
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="totpCode">Verification code</Label>
        <Input
          id="totpCode"
          value={code}
          onChange={(event) => setCode(event.currentTarget.value)}
          autoComplete="one-time-code"
          inputMode="text"
          minLength={6}
          maxLength={10}
          required
        />
      </div>
      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" fullWidth loading={loading} loadingLabel="Verifying">
        Verify
      </Button>
      <Button type="button" variant="ghost" fullWidth onClick={onCancel}>
        Cancel
      </Button>
    </form>
  );
}
