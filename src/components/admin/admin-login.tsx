"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, Lock, LogIn } from "lucide-react";
import { AcmLogo } from "@/components/acm-logo";
import { TextMask } from "@/components/ochi/animations";
import { OchiButton } from "@/components/ochi/rounded-button";

const SENTENCE_LABEL =
  "shrink-0 font-neue text-[26px] leading-[1.1] tracking-[-0.02em] text-[#F1F1F1] sm:text-[32px]";
const SENTENCE_INPUT =
  "w-full bg-transparent border-b border-[rgba(241,241,241,0.3)] py-2 font-neue text-base text-[#F1F1F1] outline-none transition-colors placeholder:text-[#787878] focus:border-[#FF6B1A] sm:text-lg";

export function AdminLogin({
  configured,
  onSignIn,
}: {
  configured: boolean;
  /** Resolves to an error message, or null on success. */
  onSignIn: (email: string, password: string) => Promise<string | null>;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const message = await onSignIn(email.trim(), password);
    if (message) setError(message);
    else setPassword("");
    setBusy(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#111111] text-[#F1F1F1]">
      <div className="acm-prism-strip h-[3px] w-full" aria-hidden="true" />

      <header className="ochi-px flex h-[68px] items-center justify-between lg:h-[74px]">
        <Link href="/" className="inline-flex items-center">
          <AcmLogo variant="mono-white" className="h-9 w-auto lg:h-10" />
        </Link>
        <Link
          href="/"
          className="ochi-small ochi-hover inline-flex items-center gap-2 font-medium text-[#F1F1F1]/75 transition-colors hover:text-[#F1F1F1]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to site
        </Link>
      </header>

      <main className="ochi-px grid flex-1 grid-cols-1 items-stretch gap-6 pb-10 pt-4 lg:grid-cols-2 lg:gap-8">
        {/* Plum crest panel — same ground as the site's marquee & crest cards */}
        <section className="relative flex min-h-[280px] flex-col justify-between overflow-hidden rounded-[20px] bg-logo-ground p-6 sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-10 opacity-[0.16] sm:-right-10"
          >
            <AcmLogo variant="mono-white" className="h-[420px] w-auto" />
          </div>

          <span className="relative z-10 inline-flex w-fit items-center gap-2 rounded-full border border-[#FF6B1A]/50 bg-[#FF6B1A]/12 px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#FF8A47]">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Core team only
          </span>

          <div className="relative z-10 mt-16 lg:mt-0">
            <h1 className="font-founders text-[64px] font-semibold uppercase leading-[54px] tracking-[-0.02em] text-white sm:text-[96px] sm:leading-[80px] xl:text-[128px] xl:leading-[104px]">
              <TextMask phrases={["Admin", "console"]} />
            </h1>
            <p className="mt-6 max-w-sm font-neue text-[15px] leading-[22px] text-white/70">
              Verify payments and manage registrations for every chapter event.
            </p>
          </div>
        </section>

        {/* Sentence-style form, like /contact and /join */}
        <section className="flex flex-col justify-center rounded-[20px] border border-[rgba(241,241,241,0.22)] bg-[#181818] p-6 sm:p-10">
          {!configured ? (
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
          ) : (
            <form onSubmit={submit} className="space-y-9">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A3A3A3]">
                Sign in with your core-member account
              </p>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
                <label htmlFor="admin-email" className={SENTENCE_LABEL}>
                  I&apos;m
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="member@acmuetnc.tech*"
                  className={SENTENCE_INPUT}
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
                <label htmlFor="admin-password" className={SENTENCE_LABEL}>
                  my password is
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••*"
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

              <div className="flex flex-wrap items-center justify-between gap-4">
                <OchiButton
                  type="submit"
                  title={busy ? "Signing in" : "Sign in"}
                  variant="orange"
                  disabled={busy}
                  icon={<LogIn size={16} aria-hidden="true" />}
                />
                <Link
                  href="/admin/forgot-password"
                  className="font-neue text-sm text-[#A3A3A3] underline decoration-white/25 underline-offset-4 transition-colors hover:text-[#F1F1F1] hover:decoration-[#FF6B1A]"
                >
                  Forgot password?
                </Link>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
