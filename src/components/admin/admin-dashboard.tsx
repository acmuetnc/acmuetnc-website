"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MouseEvent,
  type SetStateAction,
} from "react";
import type { Session } from "@supabase/supabase-js";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Gamepad2,
  Inbox,
  LayoutGrid,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Ticket,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { AcmLogo } from "@/components/acm-logo";
import { ROLE_META, hasAnyPermission, hasPermission } from "@/lib/admin-roles";
import {
  getDefaultGamathonConfig,
  type GamathonConfig,
} from "@/lib/gamathon-config-types";
import type { ChapterHierarchyData } from "@/data/hierarchy";
import { getDefaultHierarchyData } from "@/lib/hierarchy-config-types";
import type { InquiryStatus, MembershipStatus } from "@/lib/supabase/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { AdminLogin } from "./admin-login";
import { GamathonManager } from "./gamathon-manager";
import { type BracketMeta } from "./event-programs";
import {
  ADMIN_SECTIONS,
  type AdminAccessEntry,
  type AdminApplication,
  type AdminInquiry,
  type AdminProfile,
  type AdminRegistration,
  type AdminSection,
  type RegistrationNav,
  type UnassignedAuthUser,
} from "./admin-types";
import { Badge, CountPill, Kbd, cx, isTypingTarget } from "./admin-ui";
import { OverviewView } from "./views/overview-view";
import { RegistrationsView } from "./views/registrations-view";
import { CashDeskView } from "./views/cash-desk-view";
import { CouponsView } from "./views/coupons-view";
import { InboxView } from "./views/inbox-view";
import { MembersView } from "./views/members-view";
import { AccessView } from "./views/access-view";

const NAV: { id: AdminSection; label: string; short: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", short: "Home", icon: LayoutGrid },
  { id: "registrations", label: "Registrations", short: "Regs", icon: Ticket },
  { id: "cash-desk", label: "Cash desk", short: "Cash", icon: Banknote },
  { id: "coupons", label: "Coupons", short: "Coupons", icon: Tag },
  { id: "gamathon", label: "Gamathon", short: "Games", icon: Gamepad2 },
  { id: "inbox", label: "Inbox", short: "Inbox", icon: Inbox },
  { id: "members", label: "Members", short: "Team", icon: Users },
  { id: "access", label: "Access", short: "Access", icon: ShieldCheck },
];

type Toast = { tone: "ok" | "error"; text: string } | null;

const AUTH_STANDALONE_PATHS = new Set([
  "/admin/forgot-password",
  "/admin/reset-password",
]);

function sectionFromPathname(pathname: string | null): AdminSection | null {
  if (!pathname) return null;
  if (AUTH_STANDALONE_PATHS.has(pathname)) return null;
  if (pathname === "/admin") return "overview";
  if (!pathname.startsWith("/admin/")) return null;
  const seg = pathname.slice("/admin/".length).split("/")[0] as AdminSection;
  return ADMIN_SECTIONS.includes(seg) ? seg : "overview";
}

export function AdminDashboard() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const pathname = usePathname();
  const router = useRouter();

  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [fallbackSection, setFallbackSection] = useState<AdminSection>("overview");
  const isAuthStandalone = Boolean(pathname && AUTH_STANDALONE_PATHS.has(pathname));
  const routeSection = sectionFromPathname(pathname);
  const isAdminRoute = routeSection !== null;
  const section: AdminSection = routeSection ?? fallbackSection;
  const [regNav, setRegNav] = useState<{ key: number; nav: RegistrationNav }>({ key: 0, nav: {} });

  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [accessDeniedMsg, setAccessDeniedMsg] = useState<string | null>(null);

  const [registrations, setRegistrations] = useState<AdminRegistration[]>([]);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  const [gamathonConfig, setGamathonConfig] = useState<GamathonConfig>(() => getDefaultGamathonConfig());
  const [gamathonConfigVersion, setGamathonConfigVersion] = useState(0);
  const [gamathonBackend, setGamathonBackend] = useState<string | null>(null);
  const [configLoading, setConfigLoading] = useState(false);

  const [hierarchyData, setHierarchyData] = useState<ChapterHierarchyData>(() => getDefaultHierarchyData());
  const [hierarchyVersion, setHierarchyVersion] = useState(0);
  const [hierarchyBackend, setHierarchyBackend] = useState<string | null>(null);
  const [hierarchyLoading, setHierarchyLoading] = useState(false);
  const [hierarchyError, setHierarchyError] = useState<string | null>(null);

  const [accessEntries, setAccessEntries] = useState<AdminAccessEntry[]>([]);
  const [unassignedAuthUsers, setUnassignedAuthUsers] = useState<UnassignedAuthUser[]>([]);
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);

  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [membersLoading, setMembersLoading] = useState(false);

  const [busyPassCode, setBusyPassCode] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const lastFetch = useRef(0);

  const token = session?.access_token ?? null;
  const notify = useCallback((tone: "ok" | "error", text: string) => setToast({ tone, text }), []);

  /* ---------------------------------- Auth --------------------------------- */
  useEffect(() => {
    if (!supabase) {
      const raf = requestAnimationFrame(() => setAuthReady(true));
      return () => cancelAnimationFrame(raf);
    }
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setAuthReady(true);
      if (event === "PASSWORD_RECOVERY" && !isAuthStandalone) {
        router.replace("/admin/reset-password");
      }
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, isAuthStandalone, router]);

  /* ------------------------------ Path routing ----------------------------- */
  // Seamlessly migrate legacy /admin#<section> bookmarks to /admin/<section>.
  useEffect(() => {
    if (!isAdminRoute) return;
    const hash = window.location.hash.replace("#", "") as AdminSection;
    if (!hash || !ADMIN_SECTIONS.includes(hash)) return;
    router.replace(`/admin/${hash}`);
  }, [isAdminRoute, router]);

  const go = useCallback(
    (next: AdminSection, nav?: RegistrationNav) => {
      if (profile && !profile.sections.includes(next)) {
        return;
      }
      if (nav) {
        setRegNav((p) => ({ key: p.key + 1, nav }));
      } else if (next === "registrations" && section !== "registrations") {
        setRegNav((p) => ({ key: p.key + 1, nav: {} }));
      }

      if (isAdminRoute) {
        const target = `/admin/${next}`;
        if (pathname !== target) {
          router.push(target);
        }
      } else {
        setFallbackSection(next);
      }
      window.scrollTo({ top: 0 });
    },
    [isAdminRoute, pathname, profile, router, section]
  );

  const handleNavClick = useCallback(
    (e: MouseEvent<HTMLAnchorElement>, target: AdminSection) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      if (!isAdminRoute) {
        e.preventDefault();
        go(target);
        return;
      }
      if (target === "registrations" && section !== "registrations") {
        setRegNav((p) => ({ key: p.key + 1, nav: {} }));
      }
      window.scrollTo({ top: 0 });
    },
    [go, isAdminRoute, section]
  );

  /* ---------------------------------- Data --------------------------------- */
  const authed = useCallback(
    async (url: string, init?: RequestInit) => {
      const res = await fetch(url, {
        ...init,
        headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 && supabase) await supabase.auth.signOut();
      return { res, data };
    },
    [token, supabase]
  );

  const fetchRegistrations = useCallback(async () => {
    setRegLoading(true);
    try {
      const { res, data } = await authed("/api/admin/registrations");
      if (!res.ok) return setRegError(data.error || "Could not load registrations.");
      setRegError(null);
      setRegistrations(data.registrations ?? []);
    } catch {
      setRegError("Network error while loading registrations.");
    } finally {
      setRegLoading(false);
    }
  }, [authed]);

  const fetchConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      const { res, data } = await authed("/api/admin/gamathon");
      if (res.ok && data.config) {
        setGamathonConfig(data.config);
        setGamathonConfigVersion((v) => v + 1);
        setGamathonBackend(data.storageBackend ?? null);
      }
    } catch {
      /* keep defaults offline */
    } finally {
      setConfigLoading(false);
    }
  }, [authed]);

  const fetchHierarchy = useCallback(async () => {
    setHierarchyLoading(true);
    try {
      const { res, data } = await authed("/api/admin/hierarchy");
      if (res.ok && data.data) {
        setHierarchyData(data.data);
        setHierarchyVersion((v) => v + 1);
        setHierarchyBackend(data.storageBackend ?? null);
        setHierarchyError(null);
      } else {
        setHierarchyError(data.error || "Could not load chapter roster.");
      }
    } catch {
      setHierarchyError("Network error while loading chapter roster.");
    } finally {
      setHierarchyLoading(false);
    }
  }, [authed]);

  const fetchInbox = useCallback(async () => {
    setInboxLoading(true);
    try {
      const { res, data } = await authed("/api/admin/inbox");
      if (res.ok) {
        setInquiries(data.inquiries ?? []);
        setInboxError(null);
      } else {
        setInboxError(data.error || "Could not load inbox.");
      }
    } catch {
      setInboxError("Network error.");
    } finally {
      setInboxLoading(false);
    }
  }, [authed]);

  const fetchMembers = useCallback(async () => {
    setMembersLoading(true);
    try {
      const { res, data } = await authed("/api/admin/members");
      if (res.ok) {
        setApplications(data.applications ?? []);
        setMembersError(null);
      } else {
        setMembersError(data.error || "Could not load applications.");
      }
    } catch {
      setMembersError("Network error.");
    } finally {
      setMembersLoading(false);
    }
  }, [authed]);

  const fetchAccess = useCallback(async () => {
    setAccessLoading(true);
    try {
      const { res, data } = await authed("/api/admin/access");
      if (res.ok) {
        setAccessEntries(data.entries ?? []);
        setUnassignedAuthUsers(data.unassignedAuthUsers ?? []);
        setAccessError(null);
      } else {
        setAccessError(data.error || "Could not load access directory.");
      }
    } catch {
      setAccessError("Network error while loading access directory.");
    } finally {
      setAccessLoading(false);
    }
  }, [authed]);

  const refreshAll = useCallback(
    async (includeConfig: boolean) => {
      lastFetch.current = Date.now();
      setProfileLoading(true);
      try {
        const { res, data } = await authed("/api/admin/me");
        if (!res.ok || !data.user) {
          if (res.status !== 401) {
            setAccessDeniedMsg(
              data.error || "This account is not authorized to access the admin console."
            );
            setProfile(null);
          }
          return;
        }

        const nextProfile = data.user as AdminProfile;
        setProfile(nextProfile);
        setAccessDeniedMsg(null);

        if (isAdminRoute && !nextProfile.sections.includes(section)) {
          router.replace(`/admin/${nextProfile.defaultSection}`);
        } else if (!isAdminRoute && !nextProfile.sections.includes(fallbackSection)) {
          setFallbackSection(nextProfile.defaultSection);
        }

        if (
          hasAnyPermission(nextProfile.role, [
            "registrations:read",
            "registrations:read_sponsored",
          ])
        ) {
          void fetchRegistrations();
        }
        if (includeConfig && hasPermission(nextProfile.role, "gamathon:read")) {
          void fetchConfig();
        }
        if (hasPermission(nextProfile.role, "inbox:manage")) {
          void fetchInbox();
        }
        if (hasPermission(nextProfile.role, "members:manage")) {
          void fetchMembers();
          if (includeConfig) void fetchHierarchy();
        }
        if (hasPermission(nextProfile.role, "access:manage")) {
          void fetchAccess();
        }
      } catch {
        setAccessDeniedMsg("Could not verify admin role. Try syncing again.");
      } finally {
        setProfileLoading(false);
      }
    },
    [
      authed,
      fallbackSection,
      fetchAccess,
      fetchConfig,
      fetchHierarchy,
      fetchInbox,
      fetchMembers,
      fetchRegistrations,
      isAdminRoute,
      router,
      section,
    ]
  );

  // Redirect whenever the active URL section is outside the signed-in role's allowed sections.
  useEffect(() => {
    if (!isAdminRoute || !profile) return;
    if (!profile.sections.includes(section)) {
      router.replace(`/admin/${profile.defaultSection}`);
    }
  }, [isAdminRoute, profile, router, section]);

  // Load everything once per sign-in (silent token refreshes shouldn't refetch).
  const refreshRef = useRef(refreshAll);
  useEffect(() => {
    refreshRef.current = refreshAll;
  }, [refreshAll]);
  const signedIn = Boolean(token) && !isAuthStandalone;
  useEffect(() => {
    if (!signedIn) return;
    const raf = requestAnimationFrame(() => refreshRef.current(true));
    return () => cancelAnimationFrame(raf);
  }, [signedIn]);

  // Coming back to the tab pulls in new sign-ups / messages (at most every 30s).
  useEffect(() => {
    if (!token) return;
    const onFocus = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetch.current > 30_000) {
        void refreshAll(false);
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [token, refreshAll]);

  // Success toasts clear themselves; errors stay until dismissed.
  useEffect(() => {
    if (!toast || toast.tone === "error") return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  const visibleNav = useMemo(
    () => (profile ? NAV.filter((item) => profile.sections.includes(item.id)) : []),
    [profile]
  );

  // 1–N jump between permitted sections.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= visibleNav.length) go(visibleNav[n - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, visibleNav]);

  /* -------------------------------- Actions -------------------------------- */
  const signIn = async (email: string, password: string): Promise<string | null> => {
    if (!supabase) return "Supabase is not configured.";
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error ? error.message : null;
    } catch {
      return "Could not reach Supabase Auth. Please try again.";
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setAccessDeniedMsg(null);
    setRegistrations([]);
    setInquiries([]);
    setApplications([]);
    setAccessEntries([]);
    setUnassignedAuthUsers([]);
    setAccessError(null);
    setToast(null);
  };

  const review = async (
    reg: AdminRegistration,
    decision: "verify" | "decline",
    note?: string
  ): Promise<boolean> => {
    if (!token) return false;
    setBusyPassCode(reg.passCode);
    try {
      const { res, data } = await authed(
        `/api/admin/registrations/${encodeURIComponent(reg.passCode)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, note: note ?? "" }),
        }
      );
      if (!res.ok) {
        notify("error", data.error || "Could not update registration.");
        return false;
      }
      const nextStatus = decision === "verify" ? "PAYMENT_VERIFIED" : "PAYMENT_REJECTED";
      setRegistrations((list) =>
        list.map((r) =>
          r.passCode === reg.passCode
            ? {
                ...r,
                paymentStatus: nextStatus,
                verifiedBy: session?.user.email ?? r.verifiedBy,
                verifiedAt: new Date().toISOString(),
                adminNotes: decision === "decline" ? note || r.adminNotes : r.adminNotes,
              }
            : r
        )
      );
      const mail = data.alreadyInTargetState
        ? "no email (already set)"
        : data.emailDelivery?.sent
          ? "email sent"
          : "email failed";
      notify(
        data.emailDelivery?.sent || data.alreadyInTargetState ? "ok" : "error",
        `${reg.fullName} ${decision === "verify" ? "verified" : "declined"} · ${mail}`
      );
      return true;
    } catch {
      notify("error", "Network error — try again.");
      return false;
    } finally {
      setBusyPassCode(null);
    }
  };

  const patchStatus = async <T extends { id: string; status: string }>(
    url: string,
    item: T,
    status: string,
    setList: Dispatch<SetStateAction<T[]>>
  ): Promise<boolean> => {
    setBusyId(item.id);
    const prev = item.status;
    setList((l) => l.map((x) => (x.id === item.id ? { ...x, status } : x)));
    try {
      const { res, data } = await authed(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, status }),
      });
      if (!res.ok) throw new Error(data.error || "Update failed.");
      return true;
    } catch (err) {
      setList((l) => l.map((x) => (x.id === item.id ? { ...x, status: prev } : x)));
      notify("error", err instanceof Error ? err.message : "Update failed.");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  /* ------------------------------- Derived --------------------------------- */
  const liveCatalogEvents = gamathonConfig.tournaments;
  const liveBrackets = useMemo<BracketMeta[]>(
    () =>
      liveCatalogEvents.map((event, order) => ({
        id: event.id,
        programId: event.category,
        name: event.shortName,
        accent: event.accentHex,
        detail: event.formatLabel,
        order,
      })),
    [liveCatalogEvents]
  );

  const badges: Record<AdminSection, number> = {
    overview: 0,
    registrations:
      profile && !hasPermission(profile.role, "registrations:review")
        ? 0
        : registrations.filter((r) => r.paymentStatus === "PROOF_SUBMITTED_PENDING_VERIFY").length,
    "cash-desk": 0,
    coupons: 0,
    gamathon: 0,
    inbox: inquiries.filter((i) => i.status === "OPEN").length,
    members: applications.filter((a) => a.status === "PENDING").length,
    access: unassignedAuthUsers.length,
  };
  const syncing =
    profileLoading ||
    regLoading ||
    configLoading ||
    inboxLoading ||
    membersLoading ||
    hierarchyLoading ||
    accessLoading;

  /* ------------------------------ Early views ------------------------------ */
  if (isAuthStandalone) {
    return null;
  }
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111111]">
        <Loader2 className="h-5 w-5 animate-spin text-[#FF6B1A]" aria-label="Checking session" />
      </div>
    );
  }
  if (!session) return <AdminLogin configured={Boolean(supabase)} onSignIn={signIn} />;

  if (!profile && (profileLoading || !accessDeniedMsg)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111111]">
        <Loader2 className="h-5 w-5 animate-spin text-[#FF6B1A]" aria-label="Loading admin profile" />
      </div>
    );
  }

  if (accessDeniedMsg || !profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#111111] px-6 text-center text-[#F1F1F1]">
        <div className="w-full max-w-md rounded-[20px] border border-white/15 bg-[#161616] p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#ef4444]/40 bg-[#ef4444]/10 text-[#fca5a5]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-founders text-[38px] font-semibold uppercase leading-[0.9]">
            Access not granted
          </h1>
          <p className="mt-2 font-mono text-xs text-[#A3A3A3]">
            Signed in as <span className="text-[#F1F1F1]">{session.user.email}</span>
          </p>
          <p className="mt-4 text-sm leading-relaxed text-[#A3A3A3]">
            {accessDeniedMsg || "This account does not have an active admin role."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void refreshAll(true)}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/25 px-4 font-neue text-xs font-medium uppercase tracking-wider text-[#F1F1F1] transition-colors hover:bg-white hover:text-[#111111]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#FF6B1A] bg-[#FF6B1A] px-5 font-neue text-xs font-medium uppercase tracking-wider text-[#111111] transition-colors hover:border-[#F1F1F1] hover:bg-[#F1F1F1]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const roleMeta = ROLE_META[profile.role];
  const sectionAllowed = profile.sections.includes(section);
  const canOpenCashDesk = hasPermission(profile.role, "registrations:create_manual");
  const canManageGamathon = hasPermission(profile.role, "gamathon:write");
  const canAccessInbox = hasPermission(profile.role, "inbox:manage");
  const canAccessMembers = hasPermission(profile.role, "members:manage");
  const canReviewPayments = hasPermission(profile.role, "registrations:review");
  const canViewProofs = hasPermission(profile.role, "registrations:proof");
  const sponsoredOnly = !hasPermission(profile.role, "registrations:read");

  /* --------------------------------- Shell --------------------------------- */
  return (
    <div className="min-h-screen bg-[#111111] text-[#F1F1F1]">
      <div className="acm-prism-strip fixed inset-x-0 top-0 z-50 h-[3px]" aria-hidden="true" />

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-white/10 bg-[#111111] pt-[3px] lg:flex">
        <div className="flex h-[74px] items-center px-6">
          <Link href="/" aria-label="ACM UET NC home">
            <AcmLogo variant="mono-white" className="h-10 w-auto" />
          </Link>
        </div>

        <nav aria-label="Admin" className="flex-1 space-y-1 px-3 pt-4">
          {visibleNav.map((item, i) => {
            const active = section === item.id;
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={`/admin/${item.id}`}
                onClick={(e) => handleNavClick(e, item.id)}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "group flex h-11 w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left font-neue text-[15px] transition-colors duration-300",
                  active ? "bg-[#F1F1F1] text-[#111111]" : "text-[#A3A3A3] hover:bg-white/[0.05] hover:text-[#F1F1F1]"
                )}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                {badges[item.id] > 0 ? (
                  <CountPill value={badges[item.id]} />
                ) : (
                  <span className="opacity-0 transition-opacity group-hover:opacity-100">
                    <Kbd>{i + 1}</Kbd>
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="m-3 rounded-[16px] bg-logo-ground p-4">
          <div className="flex items-center justify-between gap-2">
            <Badge color={roleMeta.color}>{roleMeta.shortLabel}</Badge>
          </div>
          <p className="mt-2 truncate font-mono text-[11px] text-white/70" title={profile.email}>
            {profile.displayName || profile.email}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => void refreshAll(true)}
              disabled={syncing}
              className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/25 font-neue text-[11px] font-medium uppercase tracking-wider text-white transition-colors hover:bg-white hover:text-[#111111] disabled:opacity-60"
            >
              <RefreshCw className={cx("h-3 w-3", syncing && "animate-spin")} aria-hidden="true" />
              Sync
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 text-white/80 transition-colors hover:border-[#ef4444] hover:bg-[#ef4444] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-white/10 bg-[#111111]/85 px-5 pt-[3px] backdrop-blur-[7px] lg:hidden">
        <div className="flex items-center gap-2.5">
          <Link href="/" aria-label="ACM UET NC home">
            <AcmLogo variant="mono-white" className="h-8 w-auto" />
          </Link>
          <Badge color={roleMeta.color}>{roleMeta.shortLabel}</Badge>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void refreshAll(true)}
            aria-label="Sync"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white"
          >
            <RefreshCw className={cx("h-4 w-4", syncing && "animate-spin")} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="Sign out"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="px-5 md:px-8 lg:ml-[248px] lg:px-10 lg:pt-[3px]">
        <div className="mx-auto max-w-[1480px]">
          {!sectionAllowed ? (
            <div className="flex min-h-[50vh] items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#FF6B1A]" aria-label="Redirecting" />
            </div>
          ) : (
            <>
              {section === "overview" && (
                <OverviewView
                  registrations={registrations}
                  inquiries={inquiries}
                  applications={applications}
                  gamathonConfig={gamathonConfig}
                  onNavigate={go}
                  canAccessInbox={canAccessInbox}
                  canAccessMembers={canAccessMembers}
                  canOpenCashDesk={canOpenCashDesk}
                  canManageGamathon={canManageGamathon}
                />
              )}
              {section === "registrations" && (
                <RegistrationsView
                  key={regNav.key}
                  registrations={registrations}
                  loading={regLoading}
                  error={regError}
                  catalogBrackets={liveBrackets}
                  catalogEvents={liveCatalogEvents}
                  initial={regNav.nav}
                  accessToken={session.access_token}
                  busyPassCode={busyPassCode}
                  onReview={review}
                  onOpenCashDesk={canOpenCashDesk ? () => go("cash-desk") : undefined}
                  canReviewPayments={canReviewPayments}
                  canViewProofs={canViewProofs}
                  sponsoredOnly={sponsoredOnly}
                />
              )}
              {section === "cash-desk" && (
                <CashDeskView
                  config={gamathonConfig}
                  registrations={registrations}
                  accessToken={session.access_token}
                  adminEmail={profile.email}
                  onCreated={(created) =>
                    setRegistrations((prev) => [
                      created,
                      ...prev.filter((r) => r.passCode !== created.passCode),
                    ])
                  }
                  onNotify={notify}
                  onOpenRegistrations={(gameId) =>
                    go("registrations", {
                      program: "gamathon",
                      bracket: gameId,
                      status: "PAYMENT_VERIFIED",
                    })
                  }
                  onOpenCoupons={
                    profile.sections.includes("coupons")
                      ? () => go("coupons")
                      : undefined
                  }
                />
              )}
              {section === "coupons" && (
                <CouponsView
                  config={gamathonConfig}
                  registrations={registrations}
                  accessToken={session.access_token}
                  onConfigSaved={(next, backend) => {
                    setGamathonConfig(next);
                    setGamathonConfigVersion((v) => v + 1);
                    setGamathonBackend(backend);
                  }}
                  onNotify={notify}
                  onOpenCashDesk={() => go("cash-desk")}
                />
              )}
              {section === "gamathon" && (
                <GamathonManager
                  key={gamathonConfigVersion}
                  config={gamathonConfig}
                  storageBackend={gamathonBackend}
                  accessToken={session.access_token}
                  registrations={registrations}
                  onConfigSaved={(next, backend) => {
                    setGamathonConfig(next);
                    setGamathonBackend(backend);
                  }}
                  onNotify={notify}
                  onOpenRegistrations={(gameId) =>
                    go("registrations", { program: "gamathon", bracket: gameId, status: "ALL" })
                  }
                  onOpenCashDesk={() => go("cash-desk")}
                />
              )}
              {section === "inbox" && (
                <InboxView
                  inquiries={inquiries}
                  loading={inboxLoading}
                  error={inboxError}
                  busyId={busyId}
                  onStatus={(item, status: InquiryStatus) =>
                    patchStatus("/api/admin/inbox", item, status, setInquiries)
                  }
                />
              )}
              {section === "members" && (
                <MembersView
                  applications={applications}
                  loading={membersLoading}
                  error={membersError}
                  busyId={busyId}
                  onStatus={(item, status: MembershipStatus) =>
                    patchStatus("/api/admin/members", item, status, setApplications)
                  }
                  hierarchyData={hierarchyData}
                  hierarchyVersion={hierarchyVersion}
                  hierarchyBackend={hierarchyBackend}
                  hierarchyLoading={hierarchyLoading}
                  hierarchyError={hierarchyError}
                  accessToken={session.access_token}
                  onHierarchySaved={(next, backend) => {
                    setHierarchyData(next);
                    setHierarchyVersion((v) => v + 1);
                    setHierarchyBackend(backend);
                  }}
                  onNotify={notify}
                />
              )}
              {section === "access" && (
                <AccessView
                  entries={accessEntries}
                  unassignedAuthUsers={unassignedAuthUsers}
                  currentEmail={profile.email}
                  gamathonConfig={gamathonConfig}
                  loading={accessLoading}
                  error={accessError}
                  accessToken={session.access_token}
                  onDirectoryChanged={(entries, unassigned) => {
                    setAccessEntries(entries);
                    setUnassignedAuthUsers(unassigned);
                  }}
                  onNotify={notify}
                  onOpenGamathon={() => go("gamathon")}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Mobile tab bar */}
      {visibleNav.length > 1 && (
        <nav
          aria-label="Admin"
          data-lenis-prevent
          style={
            visibleNav.length <= 5
              ? { gridTemplateColumns: `repeat(${visibleNav.length}, minmax(0, 1fr))` }
              : undefined
          }
          className={cx(
            "fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#111111]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-[7px] lg:hidden",
            visibleNav.length <= 5
              ? "grid"
              : "flex overflow-x-auto [scrollbar-width:none]"
          )}
        >
          {visibleNav.map((item) => {
            const active = section === item.id;
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={`/admin/${item.id}`}
                onClick={(e) => handleNavClick(e, item.id)}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex h-16 min-w-0 cursor-pointer flex-col items-center justify-center gap-1 px-1 font-neue text-[10px] leading-none transition-colors",
                  visibleNav.length > 5 && "min-w-[62px] flex-1 shrink-0",
                  active ? "text-[#F1F1F1]" : "text-[#787878]"
                )}
              >
                {active && <span className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-[#FF6B1A]" aria-hidden="true" />}
                <span className="relative">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                  {badges[item.id] > 0 && (
                    <span className="absolute -right-2.5 -top-1.5">
                      <CountPill value={badges[item.id]} />
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate">{item.short}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-[84px] left-1/2 z-[70] w-[calc(100%-2.5rem)] max-w-md -translate-x-1/2 lg:bottom-6 lg:left-[calc(50%+124px)]"
        >
          <div
            className={cx(
              "flex items-start gap-3 rounded-[16px] border px-4 py-3 text-sm shadow-2xl backdrop-blur-[7px]",
              toast.tone === "ok"
                ? "border-[#34d399]/40 bg-[#0f2a22]/95 text-[#a7f3d0]"
                : "border-[#ef4444]/45 bg-[#2a1214]/95 text-[#fca5a5]"
            )}
          >
            {toast.tone === "ok" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss"
              className="cursor-pointer opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
