"use client";

import { useEffect } from "react";

/**
 * Intercepts Supabase Auth password recovery redirects when Supabase falls back
 * to the Site URL (`/`) instead of `/admin/reset-password`, forwarding the query
 * string and hash intact so the reset form can establish the recovery session.
 */
export function SupabaseRecoveryRedirect() {
  useEffect(() => {
    const { pathname, hash, search } = window.location;
    if (pathname === "/admin/reset-password") return;

    const hashParams = new URLSearchParams(hash.replace(/^#/, ""));
    const searchParams = new URLSearchParams(search);

    const isRecoveryHash = hashParams.get("type") === "recovery";
    const isRecoveryQuery = searchParams.get("type") === "recovery";
    const isRootRecoveryError =
      pathname === "/" &&
      Boolean(
        hashParams.get("error_code") || hashParams.get("error_description")
      );

    if (isRecoveryHash || isRecoveryQuery || isRootRecoveryError) {
      window.location.replace(`/admin/reset-password${search}${hash}`);
    }
  }, []);

  return null;
}
