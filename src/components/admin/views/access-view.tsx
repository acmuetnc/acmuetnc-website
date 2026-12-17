"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Eye,
  EyeOff,
  ExternalLink,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { ADMIN_ROLES, ROLE_META } from "@/lib/admin-roles";
import type { GamathonConfig } from "@/lib/gamathon-config-types";
import type { AdminRole } from "@/lib/supabase/types";
import type { AdminAccessEntry, UnassignedAuthUser } from "../admin-types";
import {
  Badge,
  Btn,
  CopyText,
  EYEBROW,
  EmptyState,
  ErrorNote,
  Field,
  IconBtn,
  PageHeader,
  SearchInput,
  Spinner,
  cx,
  timeAgo,
  useSlashFocus,
} from "../admin-ui";

const FIELD_INPUT =
  "h-11 w-full rounded-[12px] border border-[rgba(241,241,241,0.16)] bg-[#111111] px-3.5 font-neue text-base text-[#F1F1F1] outline-none transition-colors placeholder:text-[#5f5f5f] hover:border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] disabled:opacity-45 sm:h-10 sm:text-sm";

export function AccessView({
  entries,
  unassignedAuthUsers,
  currentEmail,
  gamathonConfig,
  loading,
  error,
  accessToken,
  onDirectoryChanged,
  onNotify,
  onOpenGamathon,
}: {
  entries: AdminAccessEntry[];
  unassignedAuthUsers: UnassignedAuthUser[];
  currentEmail: string;
  gamathonConfig: GamathonConfig;
  loading: boolean;
  error: string | null;
  accessToken: string;
  onDirectoryChanged: (
    entries: AdminAccessEntry[],
    unassigned: UnassignedAuthUser[]
  ) => void;
  onNotify: (tone: "ok" | "error", text: string) => void;
  onOpenGamathon: () => void;
}) {
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);

  // Grant access form state
  const [formEmail, setFormEmail] = useState("");
  const [formName, setFormName] = useState("");
  const [formRole, setFormRole] = useState<AdminRole>("treasurer");
  const [formAllSponsored, setFormAllSponsored] = useState(true);
  const [formGameIds, setFormGameIds] = useState<string[]>([]);
  const [formPassword, setFormPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Row actions
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [editingScopeId, setEditingScopeId] = useState<string | null>(null);
  const [scopeAllSponsored, setScopeAllSponsored] = useState(true);
  const [scopeDraftIds, setScopeDraftIds] = useState<string[]>([]);

  const searchRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  useSlashFocus(searchRef);

  const sponsoredGames = useMemo(
    () => gamathonConfig.tournaments.filter((t) => t.sponsored),
    [gamathonConfig.tournaments]
  );
  const gameNameById = useMemo(
    () => new Map(gamathonConfig.tournaments.map((t) => [t.id, t.shortName])),
    [gamathonConfig.tournaments]
  );

  const activeSuperAdminCount = useMemo(
    () =>
      entries.filter((e) => e.active && e.role === "super_admin").length,
    [entries]
  );
  const activeCount = useMemo(
    () => entries.filter((e) => e.active).length,
    [entries]
  );

  const q = query.trim().toLowerCase();
  const visibleEntries = useMemo(() => {
    if (!q) return entries;
    return entries.filter((e) =>
      [e.email, e.displayName ?? "", ROLE_META[e.role].label, e.role]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [entries, q]);

  const toggleInList = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const openPrefilledForm = (email: string) => {
    setFormEmail(email);
    setFormName("");
    setFormPassword("");
    setFormError(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    requestAnimationFrame(() => emailInputRef.current?.focus());
  };

  const handleGrantSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanedEmail = formEmail.trim().toLowerCase();
    if (!cleanedEmail) {
      setFormError("Enter an email address.");
      return;
    }

    if (
      formRole === "sponsor_viewer" &&
      !formAllSponsored &&
      formGameIds.length === 0
    ) {
      setFormError(
        "Select at least one sponsored game or leave 'All sponsored games' enabled."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/access", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          email: cleanedEmail,
          displayName: formName.trim() || null,
          role: formRole,
          sponsoredGameIds:
            formRole === "sponsor_viewer" && !formAllSponsored
              ? formGameIds
              : [],
          password: formPassword || undefined,
          active: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = json.error || "Could not grant admin access.";
        setFormError(msg);
        onNotify("error", msg);
        return;
      }

      onDirectoryChanged(json.entries ?? [], json.unassignedAuthUsers ?? []);
      onNotify(
        "ok",
        json.authUserCreated
          ? `${cleanedEmail} account created & assigned ${ROLE_META[formRole].label}`
          : `${cleanedEmail} assigned ${ROLE_META[formRole].label}`
      );
      setFormEmail("");
      setFormName("");
      setFormPassword("");
      setFormGameIds([]);
      setFormAllSponsored(true);
      setShowForm(false);
    } catch {
      const msg = "Network error while saving role assignment.";
      setFormError(msg);
      onNotify("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const patchEntry = async (
    entry: AdminAccessEntry,
    patch: {
      role?: AdminRole;
      active?: boolean;
      sponsoredGameIds?: string[];
    },
    successText: string
  ) => {
    setBusyId(entry.id);
    try {
      const res = await fetch("/api/admin/access", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ id: entry.id, ...patch }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify("error", json.error || "Could not update role.");
        return false;
      }
      onDirectoryChanged(json.entries ?? [], json.unassignedAuthUsers ?? []);
      onNotify("ok", successText);
      return true;
    } catch {
      onNotify("error", "Network error while updating access.");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const removeEntry = async (entry: AdminAccessEntry) => {
    setBusyId(entry.id);
    try {
      const res = await fetch(
        `/api/admin/access?id=${encodeURIComponent(entry.id)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify("error", json.error || "Could not revoke access.");
        return;
      }
      onDirectoryChanged(json.entries ?? [], json.unassignedAuthUsers ?? []);
      setConfirmRemoveId(null);
      onNotify("ok", `Removed ${entry.email} from admin roles`);
    } catch {
      onNotify("error", "Network error while revoking access.");
    } finally {
      setBusyId(null);
    }
  };

  const openScopeEditor = (entry: AdminAccessEntry) => {
    if (editingScopeId === entry.id) {
      setEditingScopeId(null);
      return;
    }
    setEditingScopeId(entry.id);
    setScopeAllSponsored(entry.sponsoredGameIds.length === 0);
    setScopeDraftIds(entry.sponsoredGameIds);
  };

  const normalizedMe = currentEmail.trim().toLowerCase();

  return (
    <div className="pb-28">
      <PageHeader
        title="Access & roles"
        meta={`${activeCount} active · ${activeSuperAdminCount} Super Admin · DB-backed permissions`}
        actions={
          <Btn
            size="sm"
            tone={showForm ? "light" : "primary"}
            icon={showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            onClick={() => {
              setShowForm((v) => !v);
              setFormError(null);
            }}
          >
            {showForm ? "Close" : "Grant access"}
          </Btn>
        }
      />

      {/* 4-role reference strip */}
      <section
        aria-label="Admin role permissions"
        className="mb-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4"
      >
        {ADMIN_ROLES.map((roleKey) => {
          const meta = ROLE_META[roleKey];
          const count = entries.filter(
            (e) => e.active && e.role === roleKey
          ).length;
          return (
            <div
              key={roleKey}
              className="flex flex-col justify-between gap-2 rounded-[14px] border border-white/10 bg-[#161616] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge color={meta.color}>{meta.label}</Badge>
                <span className="font-mono text-[11px] text-[#787878] tabular-data">
                  {count} {count === 1 ? "user" : "users"}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#A3A3A3]">
                {meta.description}
              </p>
            </div>
          );
        })}
      </section>

      {/* Grant access form */}
      {showForm && (
        <form
          onSubmit={(e) => void handleGrantSubmit(e)}
          className="mb-6 space-y-5 rounded-[18px] border border-[#FF6B1A]/35 bg-[#161616] p-4 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className={EYEBROW}>Assign or invite user</p>
              <h2 className="mt-1 font-founders text-[28px] font-semibold uppercase leading-none text-[#F1F1F1]">
                Grant admin role
              </h2>
            </div>
            <IconBtn
              label="Close grant form"
              tone="ghost"
              onClick={() => {
                setShowForm(false);
                setFormError(null);
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </IconBtn>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Email" hint="Required">
              <input
                ref={emailInputRef}
                type="email"
                required
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="treasurer@acmuetnc.tech"
                className={FIELD_INPUT}
              />
            </Field>

            <Field label="Display name" hint="Optional">
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Ayesha Nadeem"
                className={FIELD_INPUT}
              />
            </Field>

            <Field label="Role">
              <select
                value={formRole}
                onChange={(e) => setFormRole(e.target.value as AdminRole)}
                className={FIELD_INPUT}
              >
                {ADMIN_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {formRole === "sponsor_viewer" && (
            <div className="space-y-3 rounded-[14px] border border-[#C9A3FF]/30 bg-[#111111] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className={EYEBROW}>Sponsored game scope</p>
                  <p className="mt-1 text-xs text-[#A3A3A3]">
                    Sponsor Portal users only see registrations for games marked
                    sponsored.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#F1F1F1]">
                  <input
                    type="checkbox"
                    checked={formAllSponsored}
                    onChange={(e) => setFormAllSponsored(e.target.checked)}
                    className="h-4 w-4 accent-[#FF6B1A]"
                  />
                  All sponsored games ({sponsoredGames.length})
                </label>
              </div>

              {sponsoredGames.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-white/10 bg-[#161616] px-3.5 py-2.5 text-xs text-[#A3A3A3]">
                  <span>
                    No games are currently marked as sponsored in Gamathon
                    settings.
                  </span>
                  <Btn
                    size="sm"
                    tone="neutral"
                    icon={<ExternalLink className="h-3 w-3" />}
                    onClick={onOpenGamathon}
                  >
                    Gamathon settings
                  </Btn>
                </div>
              ) : (
                !formAllSponsored && (
                  <div className="flex flex-wrap gap-2">
                    {sponsoredGames.map((g) => {
                      const checked = formGameIds.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() =>
                            setFormGameIds((prev) => toggleInList(prev, g.id))
                          }
                          className={cx(
                            "inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors",
                            checked
                              ? "border-[#C9A3FF] bg-[#C9A3FF]/15 text-[#E9D5FF]"
                              : "border-white/15 text-[#A3A3A3] hover:border-white/35"
                          )}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: g.accentHex }}
                            aria-hidden="true"
                          />
                          {g.shortName}
                        </button>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
            <Field
              label="Create initial password"
              hint="Leave blank if user already has a login"
            >
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  minLength={formPassword ? 8 : undefined}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Min 8 chars (optional)"
                  className={cx(FIELD_INPUT, "pr-10")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[#787878] hover:text-[#F1F1F1]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </Field>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Btn
                size="sm"
                tone="ghost"
                onClick={() => {
                  setShowForm(false);
                  setFormError(null);
                }}
              >
                Cancel
              </Btn>
              <Btn
                type="submit"
                size="sm"
                tone="primary"
                busy={submitting}
                icon={<UserPlus className="h-3.5 w-3.5" />}
              >
                Save role
              </Btn>
            </div>
          </div>

          {formError && <ErrorNote>{formError}</ErrorNote>}
        </form>
      )}

      {/* Unassigned Supabase Auth users */}
      {unassignedAuthUsers.length > 0 && (
        <div className="mb-5 rounded-[16px] border border-[#FF6B1A]/30 bg-[#18120e] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className={EYEBROW}>Pending Auth accounts</p>
              <p className="mt-1 text-xs text-[#D4D4D4]">
                These Supabase Auth logins exist but have no admin role assigned
                yet.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {unassignedAuthUsers.map((u) => (
              <div
                key={u.id}
                className="flex items-center gap-2 rounded-full border border-white/15 bg-[#111111] py-1 pl-3 pr-1.5 text-xs"
              >
                <span className="font-mono text-[#F1F1F1]">{u.email}</span>
                <Btn
                  size="sm"
                  tone="primary"
                  onClick={() => openPrefilledForm(u.email)}
                  className="h-7 px-3 text-[10px]"
                >
                  Assign role
                </Btn>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search */}
      <div className="border-b border-white/10 pb-3">
        <SearchInput
          ref={searchRef}
          value={query}
          onChange={setQuery}
          placeholder="Search email, name, or role…"
          className="md:max-w-sm"
        />
      </div>

      {error && (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {loading && entries.length === 0 ? (
        <Spinner label="Loading access roles" />
      ) : visibleEntries.length === 0 ? (
        <EmptyState
          title={q ? "No matching users" : "No role entries"}
          body="Grant a role to let core team members or sponsors sign in."
        />
      ) : (
        <ul className="divide-y divide-white/[0.07]">
          {visibleEntries.map((entry) => {
            const meta = ROLE_META[entry.role];
            const isSelf = entry.email.toLowerCase() === normalizedMe;
            const isLastActiveSuperAdmin =
              entry.active &&
              entry.role === "super_admin" &&
              activeSuperAdminCount <= 1;
            const busy = busyId === entry.id;
            const confirmingRemove = confirmRemoveId === entry.id;
            const editingScope = editingScopeId === entry.id;

            const scopeLabel =
              entry.role !== "sponsor_viewer"
                ? null
                : entry.sponsoredGameIds.length === 0
                  ? `All sponsored (${sponsoredGames.length})`
                  : entry.sponsoredGameIds
                      .map((id) => gameNameById.get(id) ?? id)
                      .join(", ");

            return (
              <li key={entry.id} className="py-4 transition-colors hover:bg-white/[0.02]">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[15px] font-medium text-[#F1F1F1]">
                        {entry.displayName || entry.email}
                      </span>
                      {isSelf && <Badge color="#A3A3A3">You</Badge>}
                      <Badge color={meta.color}>{meta.label}</Badge>
                      {!entry.active && <Badge color="#ef4444">Suspended</Badge>}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#787878]">
                      <CopyText
                        value={entry.email}
                        label="email"
                        className="font-mono text-[#A3A3A3]"
                      />
                      <span>
                        {entry.authLinked
                          ? entry.lastSignInAt
                            ? `Last sign-in ${timeAgo(entry.lastSignInAt)}`
                            : "Auth login ready"
                          : "No login created yet"}
                      </span>
                      {scopeLabel && (
                        <span className="text-[#C9A3FF]">
                          Scope: {scopeLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    {confirmingRemove ? (
                      <>
                        <Btn
                          size="sm"
                          tone="danger"
                          busy={busy}
                          onClick={() => void removeEntry(entry)}
                        >
                          Confirm remove
                        </Btn>
                        <IconBtn
                          label="Cancel remove"
                          tone="ghost"
                          onClick={() => setConfirmRemoveId(null)}
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </IconBtn>
                      </>
                    ) : (
                      <>
                        <select
                          aria-label={`Role for ${entry.email}`}
                          value={entry.role}
                          disabled={busy || isLastActiveSuperAdmin}
                          title={
                            isLastActiveSuperAdmin
                              ? "Last active Super Admin cannot be demoted"
                              : undefined
                          }
                          onChange={(e) => {
                            const nextRole = e.target.value as AdminRole;
                            if (nextRole !== entry.role) {
                              void patchEntry(
                                entry,
                                { role: nextRole },
                                `${entry.email} switched to ${ROLE_META[nextRole].label}`
                              );
                            }
                          }}
                          className="h-10 rounded-full border border-white/20 bg-[#111111] px-3.5 font-neue text-base text-[#F1F1F1] outline-none transition-colors hover:border-white/35 focus:border-[#FF6B1A] disabled:opacity-45 sm:h-8 sm:text-xs"
                        >
                          {ADMIN_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_META[r].label}
                            </option>
                          ))}
                        </select>

                        {entry.role === "sponsor_viewer" && (
                          <Btn
                            size="sm"
                            tone={editingScope ? "light" : "neutral"}
                            icon={<SlidersHorizontal className="h-3 w-3" />}
                            onClick={() => openScopeEditor(entry)}
                          >
                            Scope
                          </Btn>
                        )}

                        <Btn
                          size="sm"
                          tone={entry.active ? "neutral" : "success"}
                          disabled={busy || isLastActiveSuperAdmin}
                          title={
                            isLastActiveSuperAdmin
                              ? "Last active Super Admin cannot be suspended"
                              : undefined
                          }
                          onClick={() =>
                            void patchEntry(
                              entry,
                              { active: !entry.active },
                              entry.active
                                ? `${entry.email} suspended`
                                : `${entry.email} reactivated`
                            )
                          }
                        >
                          {entry.active ? "Suspend" : "Activate"}
                        </Btn>

                        <IconBtn
                          label={`Remove ${entry.email}`}
                          tone="ghost"
                          disabled={busy || isLastActiveSuperAdmin}
                          title={
                            isLastActiveSuperAdmin
                              ? "Cannot remove the last active Super Admin"
                              : undefined
                          }
                          onClick={() => setConfirmRemoveId(entry.id)}
                          className="hover:border-[#ef4444]/60 hover:text-[#fca5a5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconBtn>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline sponsored game scope editor */}
                {editingScope && entry.role === "sponsor_viewer" && (
                  <div className="mt-3 space-y-3 rounded-[14px] border border-[#C9A3FF]/30 bg-[#161616] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E9D5FF]">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Visible sponsored games for {entry.displayName || entry.email}
                      </span>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#F1F1F1]">
                        <input
                          type="checkbox"
                          checked={scopeAllSponsored}
                          onChange={(e) => setScopeAllSponsored(e.target.checked)}
                          className="h-4 w-4 accent-[#FF6B1A]"
                        />
                        All sponsored games
                      </label>
                    </div>

                    {sponsoredGames.length === 0 ? (
                      <p className="text-xs text-[#A3A3A3]">
                        No games are currently marked as sponsored in Gamathon
                        settings.
                      </p>
                    ) : (
                      !scopeAllSponsored && (
                        <div className="flex flex-wrap gap-2">
                          {sponsoredGames.map((g) => {
                            const checked = scopeDraftIds.includes(g.id);
                            return (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() =>
                                  setScopeDraftIds((prev) =>
                                    toggleInList(prev, g.id)
                                  )
                                }
                                className={cx(
                                  "inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors",
                                  checked
                                    ? "border-[#C9A3FF] bg-[#C9A3FF]/15 text-[#E9D5FF]"
                                    : "border-white/15 text-[#A3A3A3] hover:border-white/35"
                                )}
                              >
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: g.accentHex }}
                                  aria-hidden="true"
                                />
                                {g.shortName}
                              </button>
                            );
                          })}
                        </div>
                      )
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Btn
                        size="sm"
                        tone="ghost"
                        onClick={() => setEditingScopeId(null)}
                      >
                        Cancel
                      </Btn>
                      <Btn
                        size="sm"
                        tone="primary"
                        busy={busy}
                        disabled={
                          !scopeAllSponsored && scopeDraftIds.length === 0
                        }
                        icon={<Check className="h-3.5 w-3.5" />}
                        onClick={async () => {
                          const ok = await patchEntry(
                            entry,
                            {
                              sponsoredGameIds: scopeAllSponsored
                                ? []
                                : scopeDraftIds,
                            },
                            `Updated sponsored scope for ${entry.email}`
                          );
                          if (ok) setEditingScopeId(null);
                        }}
                      >
                        Save scope
                      </Btn>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
