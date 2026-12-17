"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { AcmLogo } from "@/components/acm-logo";
import { TextMask } from "@/components/ochi/animations";
import { OchiButton } from "@/components/ochi/rounded-button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const SENTENCE_LABEL =
  "shrink-0 font-neue text-[24px] leading-[1.1] tracking-[-0.02em] text-[#F1F1F1] sm:text-[30px]";
const SENTENCE_INPUT =
  "w-full bg-transparent border-b border-[rgba(241,241,241,0.3)] py-2 font-neue text-base text-[#F1F1F1] outline-none transition-colors placeholder:text-[#787878] focus:border-[#FF6B1A] sm:text-lg";

function AuthShell({
  badge,
  phrases,
  subtitle,
  children,
}: {
  badge: string;
  phrases: string[];
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#111111] text-[#F1F1F1]">
      <div className="acm-prism-strip h-[3px] w-full" aria-hidden="true" />

      <header className="ochi-px flex h-[68px] items-center justify-between lg:h-[74px]">
        <Link href="/" className="inline-flex items-center">
          <AcmLogo variant="mono-white" className="h-9 w-auto lg:h-10" />
        </Link>
        <Link
          href="/admin/overview"
          className="ochi-small ochi-hover inline-flex items-center gap-2 font-medium text-[#F1F1F1]/75 transition-colors hover:text-[#F1F1F1]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to sign in
        </Link>
      </header>

      <main className="ochi-px grid flex-1 grid-cols-1 items-stretch gap-6 pb-10 pt-4 lg:grid-cols-2 lg:gap-8">
        <section className="relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-[20px] bg-logo-ground p-6 sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-10 opacity-[0.16] sm:-right-10"
          >
            <AcmLogo variant="mono-white" className="h-[420px] w-auto" />
          </div>

          <span className="relative z-10 inline-flex w-fit items-center gap-2 rounded-full border border-[#FF6B1A]/50 bg-[#FF6B1A]/12 px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#FF8A47]">
            <KeyRound className="h-3 w-3" aria-hidden="true" />
            {badge}
          </span>

          <div className="relative z-10 mt-14 lg:mt-0">
            <h1 className="font-founders text-[60px] font-semibold uppercase leading-[52px] tracking-[-0.02em] text-white sm:text-[92px] sm:leading-[78px] xl:text-[120px] xl:leading-[98px]">
              <TextMask phrases={phrases} />
            </h1>
            <p className="mt-6 max-w-sm font-neue text-[15px] leading-[22px] text-white/70">
              {subtitle}
            </p>
          </div>
        </section>

        <section className="flex flex-col justify-center rounded-[20px] border border-[rgba(241,241,241,0.22)] bg-[#181818] p-6 sm:p-10">
          {children}
        </section>
      </main>
    </div>
  );
}

export function AdminForgotPasswordView() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase) {
      setError("Supabase client is not configured.");
      return;
    }
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your admin email address.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const redirectTo = `${window.location.origin}/admin/reset-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        trimmed,
        { redirectTo }
      );
      if (resetError) {
        setError(resetError.message);
      } else {
        setSentTo(trimmed);
      }
    } catch {
      setError("Could not reach Supabase Auth. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      badge="Account recovery"
      phrases={["Reset", "access"]}
      subtitle="We will email a one-time recovery link to your registered ACM core-team account."
    >
      {!supabase ? (
        <div
          role="alert"
          className="rounded-[14px] border border-[#ef4444]/45 bg-[#ef4444]/12 p-4 text-sm text-[#fca5a5]"
        >
          Supabase client variables (
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono">
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
          </code>
          ) are not configured.
        </div>
      ) : sentTo ? (
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#34d399]/40 bg-[#10b981]/15 px-3.5 py-1 text-xs font-semibold text-[#34d399]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Recovery link sent</span>
          </div>

          <div className="space-y-2">
            <h2 className="font-founders text-[40px] font-semibold uppercase leading-[0.9] text-[#F1F1F1]">
              Check your inbox
            </h2>
            <p className="text-sm leading-relaxed text-[#A3A3A3]">
              If an admin account exists for{" "}
              <span className="font-mono text-[#F1F1F1]">{sentTo}</span>, a
              password reset link has been sent. Open the link on this device to
              choose a new password.
            </p>
          </div>

          <p className="rounded-[12px] border border-white/10 bg-[#111111] px-4 py-3 text-xs leading-relaxed text-[#787878]">
            Check your spam folder if it does not arrive within a minute. Reset
            links expire after one use.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/admin/overview"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[#FF6B1A] bg-[#FF6B1A] px-5 font-neue text-xs font-medium uppercase tracking-wider text-[#111111] transition-colors hover:border-[#F1F1F1] hover:bg-[#F1F1F1]"
            >
              Back to sign in
            </Link>
            <button
              type="button"
              onClick={() => {
                setSentTo(null);
                setError(null);
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/25 px-4 font-neue text-xs font-medium uppercase tracking-wider text-[#D4D4D4] transition-colors hover:border-white hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Use another email
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A3A3A3]">
            Send Supabase password reset email
          </p>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
            <label htmlFor="forgot-email" className={SENTENCE_LABEL}>
              My admin email is
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@acmuetnc.tech*"
              className={SENTENCE_INPUT}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[14px] border border-[#ef4444]/45 bg-[#ef4444]/12 px-4 py-3 text-sm text-[#fca5a5]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <OchiButton
              type="submit"
              title={busy ? "Sending link" : "Send reset link"}
              variant="orange"
              disabled={busy}
              icon={<Mail size={16} aria-hidden="true" />}
            />
            <Link
              href="/admin/overview"
              className="font-neue text-sm text-[#A3A3A3] underline decoration-white/25 underline-offset-4 transition-colors hover:text-[#F1F1F1] hover:decoration-[#FF6B1A]"
            >
              Remembered it? Sign in
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
}

type RecoveryPhase = "checking" | "ready" | "invalid" | "updated";

export function AdminResetPasswordView() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [phase, setPhase] = useState<RecoveryPhase>(() =>
    supabase ? "checking" : "invalid"
  );
  const [phaseMessage, setPhaseMessage] = useState<string | null>(() =>
    supabase ? null : "Supabase client is not configured."
  );

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (
        (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") &&
        session
      ) {
        setAccountEmail(session.user.email ?? null);
        setPhase((prev) => (prev === "updated" ? "updated" : "ready"));
      }
    });

    const verifyRecoveryLink = async () => {
      try {
        const url = new URL(window.location.href);
        const searchParams = url.searchParams;
        const hashParams = new URLSearchParams(
          window.location.hash.replace(/^#/, "")
        );

        const urlError =
          searchParams.get("error_description") ||
          hashParams.get("error_description") ||
          searchParams.get("error") ||
          hashParams.get("error");
        if (urlError) {
          if (!mounted) return;
          setPhase("invalid");
          setPhaseMessage(urlError.replace(/\+/g, " "));
          return;
        }

        const code = searchParams.get("code");
        const tokenHash = searchParams.get("token_hash");
        const otpType = searchParams.get("type");

        if (code) {
          const { data, error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);
          if (!mounted) return;
          if (exchangeError || !data.session) {
            setPhase("invalid");
            setPhaseMessage(
              exchangeError?.message ||
                "This password reset link is invalid or has expired."
            );
            return;
          }
          window.history.replaceState({}, "", "/admin/reset-password");
          setAccountEmail(data.session.user.email ?? null);
          setPhase("ready");
          return;
        }

        if (tokenHash && otpType === "recovery") {
          const { data, error: otpError } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: "recovery",
          });
          if (!mounted) return;
          if (otpError || !data.session) {
            setPhase("invalid");
            setPhaseMessage(
              otpError?.message ||
                "This password reset link is invalid or has expired."
            );
            return;
          }
          window.history.replaceState({}, "", "/admin/reset-password");
          setAccountEmail(data.session.user.email ?? null);
          setPhase("ready");
          return;
        }

        const hashAccessToken = hashParams.get("access_token");
        const hashRefreshToken = hashParams.get("refresh_token");
        if (hashAccessToken && hashRefreshToken) {
          const { data, error: sessionError } = await supabase.auth.setSession({
            access_token: hashAccessToken,
            refresh_token: hashRefreshToken,
          });
          if (!mounted) return;
          if (sessionError || !data.session) {
            setPhase("invalid");
            setPhaseMessage(
              sessionError?.message ||
                "This password reset link is invalid or has expired."
            );
            return;
          }
          window.history.replaceState({}, "", "/admin/reset-password");
          setAccountEmail(data.session.user.email ?? null);
          setPhase("ready");
          return;
        }

        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        if (data.session) {
          if (window.location.hash) {
            window.history.replaceState({}, "", "/admin/reset-password");
          }
          setAccountEmail(data.session.user.email ?? null);
          setPhase("ready");
          return;
        }

        setPhase("invalid");
        setPhaseMessage(
          "No active recovery session was found. Open the reset link directly from your email or request a new one."
        );
      } catch {
        if (!mounted) return;
        setPhase("invalid");
        setPhaseMessage(
          "Could not verify the recovery link. Please request a fresh password reset email."
        );
      }
    };

    void verifyRecoveryLink();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const submitNewPassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase) return;

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setPhase("updated");
    } catch {
      setError("Network error while updating your password. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      badge="Set new password"
      phrases={["New", "password"]}
      subtitle="Choose a strong password for your ACM UET NC admin console account."
    >
      {phase === "checking" && (
        <div className="flex items-center gap-3 py-10 text-sm text-[#A3A3A3]">
          <Loader2
            className="h-5 w-5 animate-spin text-[#FF6B1A]"
            aria-hidden="true"
          />
          <span>Verifying your recovery link…</span>
        </div>
      )}

      {phase === "invalid" && (
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#ef4444]/45 bg-[#ef4444]/12 px-3.5 py-1 text-xs font-semibold text-[#fca5a5]">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Recovery link unavailable</span>
          </div>

          <div className="space-y-2">
            <h2 className="font-founders text-[38px] font-semibold uppercase leading-[0.9] text-[#F1F1F1]">
              Link expired or used
            </h2>
            <p className="text-sm leading-relaxed text-[#A3A3A3]">
              {phaseMessage ||
                "This password reset link is no longer valid. Request a fresh link to continue."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/forgot-password"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[#FF6B1A] bg-[#FF6B1A] px-5 font-neue text-xs font-medium uppercase tracking-wider text-[#111111] transition-colors hover:border-[#F1F1F1] hover:bg-[#F1F1F1]"
            >
              Request new reset link
            </Link>
            <Link
              href="/admin/overview"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-white/25 px-4 font-neue text-xs font-medium uppercase tracking-wider text-[#D4D4D4] transition-colors hover:border-white hover:text-white"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      )}

      {phase === "ready" && (
        <form onSubmit={submitNewPassword} className="space-y-8">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A3A3A3]">
              Choose a new password
            </p>
            {accountEmail && (
              <p className="font-mono text-xs text-[#FF8A47]">{accountEmail}</p>
            )}
          </div>

          <div className="space-y-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
              <label htmlFor="reset-password" className={SENTENCE_LABEL}>
                New password
              </label>
              <div className="relative flex-1">
                <input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters*"
                  className={`${SENTENCE_INPUT} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-0 top-1/2 -translate-y-1/2 cursor-pointer p-1.5 text-[#787878] transition-colors hover:text-[#F1F1F1]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
              <label htmlFor="reset-confirm" className={SENTENCE_LABEL}>
                Confirm it
              </label>
              <input
                id="reset-confirm"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password*"
                className={SENTENCE_INPUT}
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[14px] border border-[#ef4444]/45 bg-[#ef4444]/12 px-4 py-3 text-sm text-[#fca5a5]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <OchiButton
            type="submit"
            title={busy ? "Updating password" : "Update password"}
            variant="orange"
            disabled={busy}
            icon={<ShieldCheck size={16} aria-hidden="true" />}
          />
        </form>
      )}

      {phase === "updated" && (
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#34d399]/40 bg-[#10b981]/15 px-3.5 py-1 text-xs font-semibold text-[#34d399]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Password updated</span>
          </div>

          <div className="space-y-2">
            <h2 className="font-founders text-[40px] font-semibold uppercase leading-[0.9] text-[#F1F1F1]">
              You&apos;re all set
            </h2>
            <p className="text-sm leading-relaxed text-[#A3A3A3]">
              Your admin password has been changed and your session is active.
              Continue straight into the console.
            </p>
          </div>

          <Link
            href="/admin/overview"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#FF6B1A] bg-[#FF6B1A] px-5 font-neue text-xs font-medium uppercase tracking-wider text-[#111111] transition-colors hover:border-[#F1F1F1] hover:bg-[#F1F1F1]"
          >
            Open admin console
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
