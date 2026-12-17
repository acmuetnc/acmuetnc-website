"use client";

// TEMPORARY visual check for the admin redesign — mock data only. Delete after review.
import { useEffect, useState } from "react";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { getDefaultGamathonConfig } from "@/lib/gamathon-config-types";

const MOCK_GAMES = [
  { id: "gamathon-pubg-mobile", name: "PUBG Mobile", feePkr: 0, teamMode: "squad" as const, maxTeamSize: 4, requiresGameTag: true },
  { id: "gamathon-tekken-7", name: "Tekken 7", feePkr: 400, teamMode: "solo" as const, maxTeamSize: 1, requiresGameTag: true },
  { id: "gamathon-fifa", name: "FIFA", feePkr: 400, teamMode: "solo" as const, maxTeamSize: 1, requiresGameTag: true },
  { id: "gamathon-chess", name: "Chess", feePkr: 250, teamMode: "solo" as const, maxTeamSize: 1, requiresGameTag: true },
];

const names = ["Ali Raza", "Hamza Tariq", "Ayesha Khan", "Usman Ghani", "Fatima Noor", "Bilal Ahmed", "Zainab Ali", "Hassan Javed", "Maryam Iqbal", "Saad Malik", "Hira Shah", "Omar Farooq", "Noor Fatima", "Ahmed Hassan", "Sana Riaz", "Talha Butt", "Iqra Aslam", "Fahad Mir"];
const statuses = ["PROOF_SUBMITTED_PENDING_VERIFY", "PAYMENT_VERIFIED", "PAYMENT_VERIFIED", "FREE_CONFIRMED", "PROOF_SUBMITTED_PENDING_VERIFY", "PAYMENT_REJECTED"];

function mockRegs() {
  const out = [];
  for (let i = 0; i < 34; i++) {
    const g = MOCK_GAMES[i % MOCK_GAMES.length];
    const st = g.feePkr === 0 ? "FREE_CONFIRMED" : statuses[i % statuses.length] === "FREE_CONFIRMED" ? "PAYMENT_VERIFIED" : statuses[i % statuses.length];
    out.push({
      passCode: `GM4-${(1000 + i * 37).toString(36).toUpperCase()}`,
      submittedAt: new Date(Date.now() - i * 3.3 * 3600_000).toISOString(),
      eventId: g.id,
      eventName: g.name,
      category: "gamathon",
      trackLabel: null,
      feePkr: g.feePkr,
      paymentStatus: st,
      fullName: names[i % names.length],
      email: `${names[i % names.length].toLowerCase().replace(" ", ".")}@gmail.com`,
      phone: `0300${(1234567 + i * 911).toString().slice(0, 7)}`,
      university: i % 3 ? "UET New Campus" : "FAST Lahore",
      rollNumber: `2023-CS-${100 + i}`,
      teamName: g.teamMode === "solo" ? null : `Team ${["Viper", "Nova", "Raptors", "Zenith"][i % 4]}`,
      teammates: g.teamMode === "solo" ? [] : ["Kamran Ali", "Rehan Saeed", "Daniyal Khan"].slice(0, g.maxTeamSize - 1),
      gameTag: g.requiresGameTag ? `KSK_${names[i % names.length].split(" ")[0]} · 51482${i}` : null,
      paymentTid: g.feePkr > 0 ? `0${(88123456789 + i * 7919).toString()}` : null,
      paymentSender: g.feePkr > 0 ? names[(i + 3) % names.length] : null,
      hasProof: g.feePkr > 0,
      verifiedBy: st === "PAYMENT_VERIFIED" ? "abd@acmuetnc.tech" : null,
      verifiedAt: st === "PAYMENT_VERIFIED" ? new Date().toISOString() : null,
      adminNotes: st === "PAYMENT_REJECTED" ? "TID doesn't match the amount received." : null,
    });
  }
  return out;
}

const inquiries = [
  { id: "i1", ticketCode: "ACM-T-4F2A", submittedAt: new Date(Date.now() - 2 * 3600_000).toISOString(), topic: "Sponsorship", routedDesk: "PR Desk", fullName: "Kashif Mehmood", email: "kashif@techhub.pk", phone: "03214567890", organization: "TechHub PK", message: "We'd love to sponsor the FIFA bracket at Gamathon 4.0. Could you share the sponsorship deck and available tiers?", status: "OPEN" },
  { id: "i2", ticketCode: "ACM-T-9C11", submittedAt: new Date(Date.now() - 26 * 3600_000).toISOString(), topic: "Food stall", routedDesk: "Events Desk", fullName: "Sara Bakes", email: "sara@sarabakes.com", phone: null, organization: "Sara Bakes", message: "Is there still space for a dessert stall on 22 Dec?", status: "OPEN" },
  { id: "i3", ticketCode: "ACM-T-1B07", submittedAt: new Date(Date.now() - 4 * 86400_000).toISOString(), topic: "General", routedDesk: "Info Desk", fullName: "Waleed Anwar", email: "waleed@gmail.com", phone: "03001234567", organization: "UET KSK", message: "When does the next workshop start?", status: "RESOLVED" },
];

const applications = [
  { id: "m1", memberCode: "ACM-M-77A1", submittedAt: new Date(Date.now() - 5 * 3600_000).toISOString(), wing: "tech", wingLabel: "Tech Wing — AI, Robotics & Dev", fullName: "Areeba Sohail", email: "areeba@gmail.com", phone: "03111234567", rollNumber: "2024-CS-55", department: "Computer Science", semester: "3", portfolioUrl: "https://github.com/areeba", motivation: "I build small ML projects and want to help run hackathons.", status: "PENDING" },
  { id: "m2", memberCode: "ACM-M-2C90", submittedAt: new Date(Date.now() - 30 * 3600_000).toISOString(), wing: "media", wingLabel: "Creative Media & Brand Design", fullName: "Danish Ali", email: "danish@gmail.com", phone: "03221234567", rollNumber: "2023-EE-12", department: "Electrical", semester: "5", portfolioUrl: null, motivation: "Video editing and photography for events.", status: "SHORTLISTED" },
  { id: "m3", memberCode: "ACM-M-5D33", submittedAt: new Date(Date.now() - 50 * 3600_000).toISOString(), wing: "pr", wingLabel: "PR, Marketing & Sponsorship", fullName: "Mahnoor Zafar", email: "mahnoor@gmail.com", phone: "03331234567", rollNumber: "2024-CS-09", department: "Computer Science", semester: "3", portfolioUrl: null, motivation: "Love talking to people and closing sponsors.", status: "PENDING" },
];

function install() {
  const regs = mockRegs();
  const now = Math.floor(Date.now() / 1000);
  localStorage.setItem(
    "sb-mwnubiabykvnzijxhxqi-auth-token",
    JSON.stringify({
      access_token: "preview",
      refresh_token: "preview",
      token_type: "bearer",
      expires_in: 360000,
      expires_at: now + 360000,
      user: { id: "u1", aud: "authenticated", email: "abd@acmuetnc.tech", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
    })
  );
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.endsWith("/api/admin/me")) {
      return json({
        ok: true,
        user: {
          id: "u1",
          email: "abd@acmuetnc.tech",
          role: "super_admin",
          displayName: "Abdul Rahman",
          sponsoredGameIds: [],
          sections: ["overview", "registrations", "cash-desk", "coupons", "gamathon", "inbox", "members", "access"],
          defaultSection: "overview",
          permissions: ["registrations:read", "registrations:read_sponsored", "registrations:review", "registrations:proof", "registrations:create_manual", "gamathon:read", "gamathon:write", "inbox:manage", "members:manage", "access:manage"],
        },
      });
    }
    if (url.includes("/api/admin/access")) {
      return json({
        ok: true,
        entries: [
          {
            id: "r1",
            userId: "u1",
            email: "abd@acmuetnc.tech",
            role: "super_admin",
            displayName: "Abdul Rahman",
            sponsoredGameIds: [],
            active: true,
            grantedBy: "preview",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            authLinked: true,
            lastSignInAt: new Date().toISOString(),
            emailConfirmed: true,
          },
        ],
        unassignedAuthUsers: [],
      });
    }
    if (url.includes("/api/admin/registrations/") && url.endsWith("/proof")) return json({ ok: true, signedUrl: "/payments/payment-qr.png" });
    if (url.includes("/api/admin/registrations/") && url.endsWith("/review")) return json({ ok: true, emailDelivery: { sent: true } });
    if (url.endsWith("/api/admin/registrations")) return json({ ok: true, registrations: regs });
    if (url.endsWith("/api/admin/gamathon")) return json({ ok: true, config: getDefaultGamathonConfig(), storageBackend: "supabase" });
    if (url.endsWith("/api/admin/inbox")) return init?.method === "PATCH" ? json({ ok: true }) : json({ ok: true, inquiries });
    if (url.endsWith("/api/admin/members")) return init?.method === "PATCH" ? json({ ok: true }) : json({ ok: true, applications });
    return real(input, init);
  };
}

export default function Page() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    install();
    const raf = requestAnimationFrame(() => setReady(true));
    const params = new URLSearchParams(window.location.search);
    const t = params.has("j")
      ? setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "j" })), 2500)
      : undefined;
    return () => {
      cancelAnimationFrame(raf);
      if (t) clearTimeout(t);
    };
  }, []);
  return ready ? <AdminDashboard /> : null;
}
