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
  Tag,
  Ticket,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { AcmLogo } from "@/components/acm-logo";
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
  type AdminApplication,
  type AdminInquiry,
  type AdminRegistration,
  type AdminSection,
  type RegistrationNav,
} from "./admin-types";
import { CountPill, Kbd, cx, isTypingTarget } from "./admin-ui";
import { OverviewView } from "./views/overview-view";
import { RegistrationsView } from "./views/registrations-view";
import { CashDeskView } from "./views/cash-desk-view";
import { CouponsView } from "./views/coupons-view";
import { InboxView } from "./views/inbox-view";
import { MembersView } from "./views/members-view";

const NAV: { id: AdminSection; label: string; short: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", short: "Home", icon: LayoutGrid },
  { id: "registrations", label: "Registrations", short: "Regs", icon: Ticket },
  { id: "cash-desk", label: "Cash desk", short: "Cash", icon: Banknote },
  { id: "coupons", label: "Coupons", short: "Coupons", icon: Tag },
  { id: "gamathon", label: "Gamathon", short: "Games", icon: Gamepad2 },
  { id: "inbox", label: "Inbox", short: "Inbox", icon: Inbox },
  { id: "members", label: "Members", short: "Team", icon: Users },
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

  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [sideLoading, setSideLoading] = useState(false);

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
    [isAdminRoute, pathname, router, section]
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

  const fetchSide = useCallback(async () => {
    setSideLoading(true);
    try {
      const [inbox, members] = await Promise.all([
        authed("/api/admin/inbox"),
        authed("/api/admin/members"),
      ]);
      if (inbox.res.ok) {
        setInquiries(inbox.data.inquiries ?? []);
        setInboxError(null);
      } else setInboxError(inbox.data.error || "Could not load inbox.");
      if (members.res.ok) {
        setApplications(members.data.applications ?? []);
        setMembersError(null);
      } else setMembersError(members.data.error || "Could not load applications.");
    } catch {
      setInboxError("Network error.");
      setMembersError("Network error.");
    } finally {
      setSideLoading(false);
    }
  }, [authed]);

  const refreshAll = useCallback(
    (includeConfig: boolean) => {
      lastFetch.current = Date.now();
      void fetchRegistrations();
      void fetchSide();
      if (includeConfig) {
        void fetchConfig();
        void fetchHierarchy();
      }
    },
    [fetchRegistrations, fetchSide, fetchConfig, fetchHierarchy]
  );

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
        refreshAll(false);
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

  // 1–5 jump between sections.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= NAV.length) go(NAV[n - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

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
    setRegistrations([]);
    setInquiries([]);
    setApplications([]);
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
    registrations: registrations.filter((r) => r.paymentStatus === "PROOF_SUBMITTED_PENDING_VERIFY").length,
    "cash-desk": 0,
    coupons: 0,
    gamathon: 0,
    inbox: inquiries.filter((i) => i.status === "OPEN").length,
    members: applications.filter((a) => a.status === "PENDING").length,
  };
  const syncing = regLoading || configLoading || sideLoading || hierarchyLoading;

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
          {NAV.map((item, i) => {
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
          <p className="truncate font-mono text-[11px] text-white/60" title={session.user.email}>
            {session.user.email}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => refreshAll(true)}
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
        <Link href="/" aria-label="ACM UET NC home">
          <AcmLogo variant="mono-white" className="h-8 w-auto" />
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => refreshAll(true)}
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
          {section === "overview" && (
            <OverviewView
              registrations={registrations}
              inquiries={inquiries}
              applications={applications}
              gamathonConfig={gamathonConfig}
              onNavigate={go}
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
              onOpenCashDesk={() => go("cash-desk")}
            />
          )}
          {section === "cash-desk" && (
            <CashDeskView
              config={gamathonConfig}
              registrations={registrations}
              accessToken={session.access_token}
              adminEmail={session.user.email ?? "core-team"}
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
              onOpenCoupons={() => go("coupons")}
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
              loading={sideLoading}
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
              loading={sideLoading}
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
        </div>
      </main>

      {/* Mobile tab bar */}
      <nav
        aria-label="Admin"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-7 border-t border-white/10 bg-[#111111]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-[7px] lg:hidden"
      >
        {NAV.map((item) => {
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
