"use client";

import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import type {
  ChapterHierarchyData,
  HierarchyPosition,
  WingId,
} from "@/data/hierarchy";
import {
  TIER_OPTIONS,
  WING_OPTIONS,
  createBlankOfficerTemplate,
  slugifyPositionId,
} from "@/lib/hierarchy-config-types";
import {
  Badge,
  Btn,
  EYEBROW,
  EmptyState,
  ErrorNote,
  Field,
  IconBtn,
  SearchInput,
  Segmented,
  useSlashFocus,
} from "./admin-ui";

type WingFilter = "all" | WingId;

const WING_META: Record<WingId, { label: string; short: string; color: string }> = {
  executive: { label: "Executive Council", short: "Exec", color: "#FF6B1A" },
  tech: { label: "Tech Wing", short: "Tech", color: "#38BDF8" },
  "non-tech": { label: "Non-Tech Wing", short: "Non-Tech", color: "#A855F7" },
};

const FIELD_INPUT =
  "h-11 w-full rounded-[12px] border border-[rgba(241,241,241,0.18)] bg-[#111111] px-3.5 font-neue text-base sm:text-sm text-[#F1F1F1] outline-none transition-colors placeholder:text-[#5f5f5f] hover:border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] disabled:opacity-45";

const FIELD_TEXTAREA =
  "w-full rounded-[12px] border border-[rgba(241,241,241,0.18)] bg-[#111111] px-3.5 py-2.5 font-neue text-base sm:text-sm text-[#F1F1F1] outline-none transition-colors placeholder:text-[#5f5f5f] hover:border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] disabled:opacity-45";

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function ChapterRosterManager({
  data,
  storageBackend,
  accessToken,
  loading,
  error,
  onSaved,
  onNotify,
}: {
  data: ChapterHierarchyData;
  storageBackend: string | null;
  accessToken: string;
  loading: boolean;
  error: string | null;
  onSaved: (next: ChapterHierarchyData, backend: string | null) => void;
  onNotify: (tone: "ok" | "error", text: string) => void;
}) {
  const [wingFilter, setWingFilter] = useState<WingFilter>("all");
  const [query, setQuery] = useState("");
  const [showSettings, setShowSettings] = useState(false);

  // Meta settings draft
  const [termDraft, setTermDraft] = useState(data.meta.term);
  const [instagramDraft, setInstagramDraft] = useState(data.meta.instagram);
  const [taglineDraft, setTaglineDraft] = useState(data.meta.tagline);

  // Reorder draft (list of positions when user drags/moves items before publishing)
  const [orderDraft, setOrderDraft] = useState<HierarchyPosition[] | null>(null);

  // Active editor state (null = list mode)
  const [editing, setEditing] = useState<{
    isNew: boolean;
    originalId: string | null;
    draft: HierarchyPosition;
    dutiesText: string;
  } | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useSlashFocus(searchRef);

  const activePositions = orderDraft ?? data.positions;
  const hasOrderChanges = orderDraft !== null;
  const hasMetaChanges =
    termDraft.trim() !== data.meta.term ||
    instagramDraft.trim() !== data.meta.instagram ||
    taglineDraft.trim() !== data.meta.tagline;

  const wingCounts = useMemo(() => {
    const counts: Record<WingId, number> = { executive: 0, tech: 0, "non-tech": 0 };
    for (const p of activePositions) {
      counts[p.wing] = (counts[p.wing] ?? 0) + 1;
    }
    return counts;
  }, [activePositions]);

  const q = query.trim().toLowerCase();
  const visiblePositions = useMemo(() => {
    return activePositions.filter((p) => {
      if (wingFilter !== "all" && p.wing !== wingFilter) return false;
      if (!q) return true;
      return [p.name, p.title, p.shortTitle, p.department ?? "", p.tier, p.contact.email]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [activePositions, wingFilter, q]);

  const canReorder = wingFilter === "all" && !q;

  const persistHierarchy = async (
    nextData: ChapterHierarchyData,
    successMessage: string
  ): Promise<boolean> => {
    setSaving(true);
    setLocalError(null);
    try {
      const res = await fetch("/api/admin/hierarchy", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ data: nextData }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = json.error || "Could not save chapter roster.";
        setLocalError(msg);
        onNotify("error", msg);
        return false;
      }
      const saved: ChapterHierarchyData = json.data ?? nextData;
      const backend: string | null = json.storageBackend ?? storageBackend;
      onSaved(saved, backend);
      setOrderDraft(null);
      setTermDraft(saved.meta.term);
      setInstagramDraft(saved.meta.instagram);
      setTaglineDraft(saved.meta.tagline);
      onNotify("ok", successMessage);
      return true;
    } catch {
      const msg = "Network error while saving roster.";
      setLocalError(msg);
      onNotify("error", msg);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const openNewEditor = () => {
    setLocalError(null);
    setConfirmDeleteId(null);
    const blank = createBlankOfficerTemplate({
      ...data,
      positions: activePositions,
    });
    setEditing({
      isNew: true,
      originalId: null,
      draft: blank,
      dutiesText: "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openEditOfficer = (officer: HierarchyPosition) => {
    setLocalError(null);
    setConfirmDeleteId(null);
    setEditing({
      isNew: false,
      originalId: officer.id,
      draft: structuredClone(officer),
      dutiesText: officer.duties.join("\n"),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateDraft = (patch: Partial<HierarchyPosition>) => {
    setEditing((prev) =>
      prev ? { ...prev, draft: { ...prev.draft, ...patch } } : null
    );
  };

  const updateDraftContact = (
    field: keyof HierarchyPosition["contact"],
    value: string
  ) => {
    setEditing((prev) =>
      prev
        ? {
            ...prev,
            draft: {
              ...prev.draft,
              contact: { ...prev.draft.contact, [field]: value },
            },
          }
        : null
    );
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editing) return;

    setUploadingPhoto(true);
    setLocalError(null);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set(
        "slug",
        slugifyPositionId(
          editing.draft.name || editing.draft.title || editing.draft.id
        ) || "member"
      );

      const res = await fetch("/api/admin/hierarchy/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = json.error || "Could not upload portrait.";
        setLocalError(msg);
        onNotify("error", msg);
        return;
      }
      if (typeof json.url === "string" && json.url) {
        updateDraft({ picture: json.url });
        onNotify("ok", "Portrait uploaded — save member to publish");
      }
    } catch {
      const msg = "Network error while uploading portrait.";
      setLocalError(msg);
      onNotify("error", msg);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveEditor = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;

    const name = editing.draft.name.trim();
    const title = editing.draft.title.trim();
    if (!name) {
      setLocalError("Enter the member's full name.");
      return;
    }
    if (!title) {
      setLocalError("Enter the member's role title.");
      return;
    }

    const tierObj =
      TIER_OPTIONS.find((t) => t.rank === editing.draft.rank) ?? TIER_OPTIONS[3];

    const duties = editing.dutiesText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const resolvedId = editing.isNew
      ? slugifyPositionId(title) || slugifyPositionId(name) || editing.draft.id
      : editing.originalId || editing.draft.id;

    const prepared: HierarchyPosition = {
      ...editing.draft,
      id: resolvedId,
      name,
      title,
      shortTitle: editing.draft.shortTitle.trim() || title,
      tier: tierObj.label,
      department: editing.draft.department?.trim() || null,
      picture: editing.draft.picture.trim() || "/team/president.jpg",
      description: editing.draft.description.trim(),
      bio: editing.draft.bio.trim(),
      duties,
      contact: {
        email: editing.draft.contact.email.trim(),
        phone: editing.draft.contact.phone.trim(),
        linkedin: editing.draft.contact.linkedin.trim(),
        instagram: editing.draft.contact.instagram.trim(),
      },
    };

    const nextPositions = editing.isNew
      ? [...activePositions, prepared]
      : activePositions.map((p) =>
          p.id === editing.originalId ? prepared : p
        );

    const ok = await persistHierarchy(
      { ...data, positions: nextPositions },
      editing.isNew
        ? `${prepared.name} added to chapter roster`
        : `${prepared.name} updated and published`
    );
    if (ok) {
      setEditing(null);
    }
  };

  const handleDeleteOfficer = async (officer: HierarchyPosition) => {
    if (activePositions.length <= 1) {
      onNotify("error", "Keep at least one member in the chapter roster.");
      setConfirmDeleteId(null);
      return;
    }
    const nextPositions = activePositions.filter((p) => p.id !== officer.id);
    const ok = await persistHierarchy(
      { ...data, positions: nextPositions },
      `${officer.name} removed from roster`
    );
    if (ok) setConfirmDeleteId(null);
  };

  const moveOfficer = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= activePositions.length) return;
    const copy = [...activePositions];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setOrderDraft(copy);
  };

  const saveOrderAndMeta = async () => {
    await persistHierarchy(
      {
        ...data,
        meta: {
          ...data.meta,
          term: termDraft.trim() || data.meta.term,
          instagram: instagramDraft.trim() || data.meta.instagram,
          tagline: taglineDraft.trim() || data.meta.tagline,
        },
        positions: activePositions,
      },
      "Chapter roster published live"
    );
  };

  /* --------------------------- Editor sub-view --------------------------- */
  if (editing) {
    const d = editing.draft;
    const managerOptions = activePositions.filter(
      (p) => p.id !== editing.originalId
    );

    return (
      <form onSubmit={handleSaveEditor} className="space-y-6 pb-28">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <IconBtn
              label="Back to roster"
              onClick={() => {
                setEditing(null);
                setLocalError(null);
              }}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </IconBtn>
            <div className="min-w-0">
              <p className={EYEBROW}>
                {editing.isNew ? "New chapter seat" : `Editing · ${d.id}`}
              </p>
              <h2 className="truncate font-founders text-[30px] font-semibold uppercase leading-none text-[#F1F1F1]">
                {d.name.trim() || "Untitled member"}
              </h2>
            </div>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <Btn
              size="sm"
              tone="ghost"
              onClick={() => {
                setEditing(null);
                setLocalError(null);
              }}
            >
              Cancel
            </Btn>
            <Btn
              type="submit"
              size="sm"
              tone="primary"
              busy={saving}
              icon={<Save className="h-3.5 w-3.5" />}
            >
              Save &amp; publish
            </Btn>
          </div>
        </div>

        {localError && <ErrorNote>{localError}</ErrorNote>}

        {/* Portrait uploader + path */}
        <div className="flex flex-col gap-4 rounded-[16px] border border-white/10 bg-[#161616] p-4 sm:flex-row sm:items-center">
          <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-[12px] border border-white/15 bg-[#111111]">
            {d.picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={d.picture}
                alt={d.name || "Member portrait"}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-founders text-2xl font-bold text-[#787878]">
                {initialsFor(d.name || d.title)}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handlePhotoUpload}
              />
              <Btn
                size="sm"
                tone="neutral"
                busy={uploadingPhoto}
                icon={<ImagePlus className="h-3.5 w-3.5" />}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadingPhoto ? "Uploading…" : "Upload portrait"}
              </Btn>
              <span className="font-mono text-[11px] text-[#787878]">
                PNG, JPG, WebP · max 5 MB
              </span>
            </div>
            <input
              type="text"
              value={d.picture}
              onChange={(e) => updateDraft({ picture: e.target.value })}
              placeholder="/team/president.jpg or https://…"
              aria-label="Portrait image URL"
              className={FIELD_INPUT}
            />
          </div>
        </div>

        {/* Core Identity */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name" hint="Required">
            <input
              type="text"
              required
              value={d.name}
              onChange={(e) => updateDraft({ name: e.target.value })}
              placeholder="e.g. Ayesha Khan"
              className={FIELD_INPUT}
            />
          </Field>

          <Field label="Role title" hint="Required">
            <input
              type="text"
              required
              value={d.title}
              onChange={(e) => updateDraft({ title: e.target.value })}
              placeholder="e.g. Head of Web Development"
              className={FIELD_INPUT}
            />
          </Field>

          <Field label="Short title" hint="Shown on badges & cards">
            <input
              type="text"
              value={d.shortTitle}
              onChange={(e) => updateDraft({ shortTitle: e.target.value })}
              placeholder="e.g. Web Dev Head"
              className={FIELD_INPUT}
            />
          </Field>

          <Field label="Department" hint="Optional">
            <input
              type="text"
              value={d.department ?? ""}
              onChange={(e) => updateDraft({ department: e.target.value })}
              placeholder="e.g. Web Development"
              className={FIELD_INPUT}
            />
          </Field>

          <Field label="Wing">
            <select
              value={d.wing}
              onChange={(e) => updateDraft({ wing: e.target.value as WingId })}
              className={FIELD_INPUT}
            >
              {WING_OPTIONS.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Tier / Rank">
            <select
              value={d.rank}
              onChange={(e) => {
                const rank = Number(e.target.value);
                const tier =
                  TIER_OPTIONS.find((t) => t.rank === rank)?.label ?? "Head";
                updateDraft({ rank, tier });
              }}
              className={FIELD_INPUT}
            >
              {TIER_OPTIONS.map((t) => (
                <option key={t.rank} value={t.rank}>
                  Tier {t.rank} · {t.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Reports to" hint="Chain of command" className="sm:col-span-2">
            <select
              value={d.nextInHierarchy ?? ""}
              onChange={(e) =>
                updateDraft({ nextInHierarchy: e.target.value || null })
              }
              className={FIELD_INPUT}
            >
              <option value="">None (Top of chapter)</option>
              {managerOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.shortTitle} — {m.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {/* Contact details */}
        <div className="space-y-3 border-t border-white/10 pt-5">
          <p className={EYEBROW}>Contact &amp; socials</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Email">
              <input
                type="email"
                value={d.contact.email}
                onChange={(e) => updateDraftContact("email", e.target.value)}
                placeholder="name@acmuetnc.tech"
                className={FIELD_INPUT}
              />
            </Field>
            <Field label="Phone / WhatsApp">
              <input
                type="tel"
                value={d.contact.phone}
                onChange={(e) => updateDraftContact("phone", e.target.value)}
                placeholder="+92 3XX XXXXXXX"
                className={FIELD_INPUT}
              />
            </Field>
            <Field label="Instagram URL">
              <input
                type="url"
                value={d.contact.instagram}
                onChange={(e) => updateDraftContact("instagram", e.target.value)}
                placeholder="https://instagram.com/..."
                className={FIELD_INPUT}
              />
            </Field>
            <Field label="LinkedIn URL">
              <input
                type="url"
                value={d.contact.linkedin}
                onChange={(e) => updateDraftContact("linkedin", e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className={FIELD_INPUT}
              />
            </Field>
          </div>
        </div>

        {/* Bio & Duties */}
        <div className="space-y-4 border-t border-white/10 pt-5">
          <p className={EYEBROW}>Profile copy</p>
          <Field label="Role summary" hint="Shown on /hierarchy & home page">
            <textarea
              rows={3}
              value={d.description}
              onChange={(e) => updateDraft({ description: e.target.value })}
              placeholder="Short 1–2 sentence overview of this seat's responsibilities…"
              className={FIELD_TEXTAREA}
            />
          </Field>

          <Field label="Key duties" hint="One duty per line">
            <textarea
              rows={4}
              value={editing.dutiesText}
              onChange={(e) =>
                setEditing((prev) =>
                  prev ? { ...prev, dutiesText: e.target.value } : null
                )
              }
              placeholder={"Lead technical workshops\nCoordinate with wing directors"}
              className={FIELD_TEXTAREA}
            />
          </Field>

          <Field label="Bio" hint="Optional extended bio">
            <textarea
              rows={2}
              value={d.bio}
              onChange={(e) => updateDraft({ bio: e.target.value })}
              placeholder="Optional personal note or background…"
              className={FIELD_TEXTAREA}
            />
          </Field>
        </div>

        {/* Mobile sticky save bar */}
        <div className="fixed inset-x-0 bottom-[64px] z-30 border-t border-white/10 bg-[#111111]/95 px-5 py-3 backdrop-blur-md sm:static sm:border-0 sm:bg-transparent sm:p-0">
          <div className="flex items-center justify-end gap-2">
            <Btn
              tone="ghost"
              onClick={() => {
                setEditing(null);
                setLocalError(null);
              }}
            >
              Cancel
            </Btn>
            <Btn
              type="submit"
              tone="primary"
              busy={saving}
              icon={<Save className="h-3.5 w-3.5" />}
            >
              Save &amp; publish
            </Btn>
          </div>
        </div>
      </form>
    );
  }

  /* ---------------------------- Roster list view ---------------------------- */
  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="space-y-2.5 border-b border-white/10 pb-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <SearchInput
            ref={searchRef}
            value={query}
            onChange={setQuery}
            placeholder="Search member, title, dept…"
            className="sm:max-w-sm sm:flex-1"
          />

          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <Btn
              size="sm"
              tone={showSettings ? "light" : "neutral"}
              icon={<SlidersHorizontal className="h-3.5 w-3.5" />}
              onClick={() => setShowSettings((v) => !v)}
            >
              Term {data.meta.term}
            </Btn>
            <Btn
              size="sm"
              tone="primary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={openNewEditor}
            >
              Add member
            </Btn>
          </div>
        </div>

        <Segmented<WingFilter>
          label="Filter roster by wing"
          value={wingFilter}
          onChange={setWingFilter}
          options={[
            { value: "all", label: "All", count: activePositions.length },
            {
              value: "executive",
              label: "Exec",
              count: wingCounts.executive,
              dot: WING_META.executive.color,
            },
            {
              value: "tech",
              label: "Tech",
              count: wingCounts.tech,
              dot: WING_META.tech.color,
            },
            {
              value: "non-tech",
              label: "Non-Tech",
              count: wingCounts["non-tech"],
              dot: WING_META["non-tech"].color,
            },
          ]}
        />
      </div>

      {/* Collapsible Chapter Settings */}
      {showSettings && (
        <div className="space-y-4 rounded-[16px] border border-white/10 bg-[#161616] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className={EYEBROW}>Chapter metadata</p>
              <p className="mt-1 text-xs text-[#787878]">
                Shown across /, /hierarchy, /contact, and /join
                {storageBackend ? ` · stored in ${storageBackend}` : ""}
              </p>
            </div>
            <IconBtn label="Close settings" tone="ghost" onClick={() => setShowSettings(false)}>
              <X className="h-4 w-4" aria-hidden="true" />
            </IconBtn>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <Field label="Term">
              <input
                type="text"
                value={termDraft}
                onChange={(e) => setTermDraft(e.target.value)}
                placeholder="2026–27"
                className={FIELD_INPUT}
              />
            </Field>
            <Field label="Chapter Instagram URL" className="sm:col-span-2">
              <input
                type="url"
                value={instagramDraft}
                onChange={(e) => setInstagramDraft(e.target.value)}
                placeholder="https://www.instagram.com/acmuetnewcampus/"
                className={FIELD_INPUT}
              />
            </Field>
            <Field label="Tagline" className="sm:col-span-3">
              <input
                type="text"
                value={taglineDraft}
                onChange={(e) => setTaglineDraft(e.target.value)}
                placeholder="Advancing Computing as a Science & Profession"
                className={FIELD_INPUT}
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {hasMetaChanges && (
              <Btn
                size="sm"
                tone="ghost"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => {
                  setTermDraft(data.meta.term);
                  setInstagramDraft(data.meta.instagram);
                  setTaglineDraft(data.meta.tagline);
                }}
              >
                Reset
              </Btn>
            )}
            <Btn
              size="sm"
              tone="primary"
              busy={saving}
              disabled={!hasMetaChanges && !hasOrderChanges}
              icon={<Check className="h-3.5 w-3.5" />}
              onClick={() => void saveOrderAndMeta()}
            >
              Save settings
            </Btn>
          </div>
        </div>
      )}

      {(error || localError) && <ErrorNote>{localError || error}</ErrorNote>}

      {loading && activePositions.length === 0 ? (
        <div className="flex items-center justify-center gap-2.5 py-16 text-sm text-[#A3A3A3]">
          <Loader2 className="h-4 w-4 animate-spin text-[#FF6B1A]" aria-hidden="true" />
          <span>Loading chapter roster</span>
        </div>
      ) : visiblePositions.length === 0 ? (
        <EmptyState
          title="No matching members"
          body="Clear your search or add a new seat to the chapter roster."
          action={
            <Btn
              size="sm"
              tone="primary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={openNewEditor}
            >
              Add member
            </Btn>
          }
        />
      ) : (
        <ul className="divide-y divide-white/[0.07]">
          {visiblePositions.map((officer) => {
            const fullIndex = activePositions.findIndex((p) => p.id === officer.id);
            const wing = WING_META[officer.wing];
            const confirmingDelete = confirmDeleteId === officer.id;

            return (
              <li
                key={officer.id}
                className="flex items-center gap-3 py-3 transition-colors hover:bg-white/[0.025] sm:gap-4 sm:px-2"
              >
                {/* Precedence */}
                <span className="hidden w-7 shrink-0 font-mono text-xs text-[#666] tabular-data sm:inline">
                  {String(fullIndex + 1).padStart(2, "0")}
                </span>

                {/* Portrait */}
                <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-[8px] border border-white/15 bg-[#181818]">
                  {officer.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={officer.picture}
                      alt={officer.name}
                      loading="lazy"
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-founders text-sm font-bold text-[#787878]">
                      {initialsFor(officer.name)}
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[15px] font-medium text-[#F1F1F1]">
                      {officer.name}
                    </span>
                    <Badge color={wing.color}>{wing.short}</Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#A3A3A3]">
                    {officer.title}
                    {officer.department ? ` · ${officer.department}` : ""}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-1.5">
                  {confirmingDelete ? (
                    <>
                      <Btn
                        size="sm"
                        tone="danger"
                        busy={saving}
                        onClick={() => void handleDeleteOfficer(officer)}
                      >
                        Remove
                      </Btn>
                      <IconBtn
                        label="Cancel removal"
                        tone="ghost"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </IconBtn>
                    </>
                  ) : (
                    <>
                      {canReorder && (
                        <div className="hidden items-center gap-1 md:flex">
                          <IconBtn
                            label={`Move ${officer.name} up`}
                            tone="ghost"
                            disabled={fullIndex <= 0 || saving}
                            onClick={() => moveOfficer(fullIndex, -1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </IconBtn>
                          <IconBtn
                            label={`Move ${officer.name} down`}
                            tone="ghost"
                            disabled={
                              fullIndex >= activePositions.length - 1 || saving
                            }
                            onClick={() => moveOfficer(fullIndex, 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </IconBtn>
                        </div>
                      )}

                      <Btn
                        size="sm"
                        tone="neutral"
                        icon={<Pencil className="h-3 w-3" />}
                        onClick={() => openEditOfficer(officer)}
                      >
                        <span className="hidden sm:inline">Edit</span>
                      </Btn>

                      <IconBtn
                        label={`Remove ${officer.name}`}
                        tone="ghost"
                        onClick={() => setConfirmDeleteId(officer.id)}
                        className="hover:border-[#ef4444]/60 hover:text-[#fca5a5]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </IconBtn>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Sticky bar when order or settings have unsaved changes */}
      {(hasOrderChanges || hasMetaChanges) && (
        <div className="fixed inset-x-0 bottom-[68px] z-30 mx-auto max-w-xl px-4 lg:bottom-6 lg:left-[248px]">
          <div className="flex items-center justify-between gap-3 rounded-full border border-[#FF6B1A]/50 bg-[#181818]/95 px-4 py-2.5 shadow-2xl backdrop-blur-md">
            <span className="truncate font-mono text-xs text-[#F1F1F1]">
              {hasOrderChanges ? "Unsaved roster order" : "Unsaved chapter settings"}
            </span>
            <div className="flex items-center gap-2">
              <Btn
                size="sm"
                tone="ghost"
                onClick={() => {
                  setOrderDraft(null);
                  setTermDraft(data.meta.term);
                  setInstagramDraft(data.meta.instagram);
                  setTaglineDraft(data.meta.tagline);
                }}
              >
                Discard
              </Btn>
              <Btn
                size="sm"
                tone="primary"
                busy={saving}
                icon={<Save className="h-3.5 w-3.5" />}
                onClick={() => void saveOrderAndMeta()}
              >
                Publish
              </Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
