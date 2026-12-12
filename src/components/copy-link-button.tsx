"use client";

import { Check, Link2 } from "lucide-react";
import { useState } from "react";
import { Rounded } from "@/components/ochi/rounded-button";
import { resolveShareUrl } from "@/lib/domains";

export function CopyLinkButton({
  path,
  label = "Copy Form Link",
  variant = "ochi",
  iconOnly = false,
}: {
  path: string;
  label?: string;
  variant?: "ochi" | "arena";
  iconOnly?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      const fullUrl = resolveShareUrl(
        path,
        window.location.origin,
        window.location.host
      );
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  if (variant === "arena" && iconOnly) {
    return (
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Link copied" : label}
        title={copied ? "Link copied" : "Copy link"}
        className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/25 transition-colors hover:border-[#ffc2a9] hover:text-[#ffc2a9]"
      >
        {copied ? (
          <Check className="h-4 w-4 text-[var(--free-ink)]" aria-hidden="true" />
        ) : (
          <Link2 className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    );
  }

  if (variant === "arena") {
    return (
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-white/25 bg-[#18104a] px-4 text-xs font-bold text-white hover:border-[#FF2E88] transition-colors"
      >
        {copied ? (
          <>
            <Check
              className="h-3.5 w-3.5 text-[var(--free-ink)]"
              aria-hidden="true"
            />
            <span>Link Copied</span>
          </>
        ) : (
          <>
            <Link2 className="h-3.5 w-3.5 text-[#FF2E88]" aria-hidden="true" />
            <span>{label}</span>
          </>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="group inline-flex items-center rounded-full border border-[rgba(241,241,241,0.34)] bg-transparent text-[#F1F1F1] hover:border-[#FF6B1A] hover:text-[#111111] transition-colors duration-300 cursor-pointer"
    >
      <Rounded className="py-1.5" backgroundColor="#FF6B1A">
        <span className="relative z-10 inline-flex items-center gap-2 pl-4 pr-2 py-0.5 font-neue text-xs uppercase font-medium tracking-wider">
          <span>{copied ? "Link Copied" : label}</span>
        </span>
        <span
          aria-hidden="true"
          className="relative z-10 flex items-center justify-center w-7 h-7 mr-1.5 rounded-full bg-[#111111] text-[#FF6B1A] group-hover:text-[#F1F1F1] transition-colors"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[var(--free-ink)]" />
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
        </span>
      </Rounded>
    </button>
  );
}
