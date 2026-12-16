import {
  hierarchyData as bundledHierarchyData,
  type ChapterHierarchyData,
  type HierarchyPosition,
  type HierarchyTier,
  type HierarchyWing,
  type WingId,
} from "@/data/hierarchy";

export const TIER_OPTIONS: HierarchyTier[] = [
  { rank: 1, key: "president", label: "President" },
  { rank: 2, key: "executive-council", label: "Executive Council" },
  { rank: 3, key: "director", label: "Director" },
  { rank: 4, key: "head", label: "Head" },
];

export const WING_OPTIONS: { id: WingId; label: string }[] = [
  { id: "executive", label: "Executive Council" },
  { id: "tech", label: "Tech Wing" },
  { id: "non-tech", label: "Non-Tech Wing" },
];

export function slugifyPositionId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function getDefaultHierarchyData(): ChapterHierarchyData {
  return structuredClone(bundledHierarchyData);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function asWing(value: unknown): WingId {
  if (value === "executive" || value === "tech" || value === "non-tech") {
    return value;
  }
  return "tech";
}

function asRank(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 4;
  return Math.min(4, Math.max(1, Math.round(n)));
}

function tierLabelForRank(rank: number, tiers: HierarchyTier[]): string {
  return (
    tiers.find((t) => t.rank === rank)?.label ??
    TIER_OPTIONS.find((t) => t.rank === rank)?.label ??
    "Head"
  );
}

function sanitizePosition(
  raw: unknown,
  tiers: HierarchyTier[],
  index: number
): HierarchyPosition | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const name = asString(obj.name);
  const title = asString(obj.title);
  if (!name && !title) return null;

  const id =
    slugifyPositionId(asString(obj.id)) ||
    slugifyPositionId(title || name) ||
    `member-${index + 1}`;

  const rank = asRank(obj.rank);
  const wing = asWing(obj.wing);
  const shortTitle = asString(obj.shortTitle) || title || name;
  const tier = asString(obj.tier) || tierLabelForRank(rank, tiers);
  const departmentRaw = asString(obj.department);
  const department = departmentRaw || null;

  const duties = Array.isArray(obj.duties)
    ? obj.duties
        .map((d) => (typeof d === "string" ? d.trim() : ""))
        .filter(Boolean)
        .slice(0, 12)
    : [];

  const rawContact =
    obj.contact && typeof obj.contact === "object"
      ? (obj.contact as Record<string, unknown>)
      : {};

  const rawSource =
    obj.source && typeof obj.source === "object"
      ? (obj.source as Record<string, unknown>)
      : null;

  const picture = asString(obj.picture) || "/team/president.jpg";
  const nextInHierarchy = asString(obj.nextInHierarchy) || null;

  return {
    id,
    title: title || shortTitle,
    shortTitle,
    alternateTitles: Array.isArray(obj.alternateTitles)
      ? obj.alternateTitles
          .map((t) => (typeof t === "string" ? t.trim() : ""))
          .filter(Boolean)
      : undefined,
    name: name || title,
    picture,
    description: asString(obj.description),
    duties,
    rank,
    tier,
    wing,
    department,
    icon: asString(obj.icon) || (rank === 1 ? "crown" : rank === 2 ? "shield" : rank === 3 ? "compass" : "cpu"),
    nextInHierarchy,
    directReports: [],
    supersedes: [],
    chainOfCommand: [],
    peers: [],
    precedence: index + 1,
    precededBy: null,
    precedes: null,
    bio: asString(obj.bio),
    contact: {
      email: asString(rawContact.email),
      phone: asString(rawContact.phone),
      linkedin: asString(rawContact.linkedin),
      instagram: asString(rawContact.instagram),
    },
    source: rawSource
      ? {
          instagramPost: asString(rawSource.instagramPost),
          poster: asString(rawSource.poster),
          photo: asString(rawSource.photo),
        }
      : null,
  };
}

/**
 * Recomputes precedence, prev/next navigation, directReports, chainOfCommand,
 * peers, and supersedes so adding/reordering/deleting seats in /admin never
 * breaks the 3D hierarchy showcase or contact routing.
 */
function recomputeGraph(positions: HierarchyPosition[]): HierarchyPosition[] {
  const ids = new Set(positions.map((p) => p.id));
  const byId = new Map(positions.map((p) => [p.id, p]));

  // Clean invalid nextInHierarchy pointers & prevent self-loops
  for (const p of positions) {
    if (p.nextInHierarchy && (!ids.has(p.nextInHierarchy) || p.nextInHierarchy === p.id)) {
      p.nextInHierarchy = null;
    }
  }

  // Compute directReports
  const reportsMap = new Map<string, string[]>();
  for (const p of positions) {
    if (p.nextInHierarchy) {
      const list = reportsMap.get(p.nextInHierarchy) ?? [];
      list.push(p.id);
      reportsMap.set(p.nextInHierarchy, list);
    }
  }

  // Compute chainOfCommand (from root down to immediate superior, cycle-safe)
  const getChain = (pos: HierarchyPosition): string[] => {
    const chain: string[] = [];
    const seen = new Set<string>([pos.id]);
    let cur = pos.nextInHierarchy;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      chain.unshift(cur);
      cur = byId.get(cur)?.nextInHierarchy ?? null;
    }
    return chain;
  };

  // Compute supersedes (all descendants in reporting tree, cycle-safe)
  const getDescendants = (rootId: string): string[] => {
    const out: string[] = [];
    const visited = new Set<string>([rootId]);
    const queue = [...(reportsMap.get(rootId) ?? [])];
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (visited.has(id)) continue;
      visited.add(id);
      out.push(id);
      for (const child of reportsMap.get(id) ?? []) {
        if (!visited.has(child)) queue.push(child);
      }
    }
    return out;
  };

  return positions.map((pos, index) => {
    const peers = positions
      .filter((other) => other.id !== pos.id && other.rank === pos.rank && other.wing === pos.wing)
      .map((other) => other.id);

    return {
      ...pos,
      precedence: index + 1,
      precededBy: index > 0 ? positions[index - 1].id : null,
      precedes: index < positions.length - 1 ? positions[index + 1].id : null,
      directReports: reportsMap.get(pos.id) ?? [],
      chainOfCommand: getChain(pos),
      supersedes: getDescendants(pos.id),
      peers,
    };
  });
}

export function normalizeHierarchyData(raw: unknown): ChapterHierarchyData {
  const defaults = getDefaultHierarchyData();
  if (!raw || typeof raw !== "object") return defaults;
  const obj = raw as Record<string, unknown>;

  const rawMeta =
    obj.meta && typeof obj.meta === "object"
      ? (obj.meta as Record<string, unknown>)
      : {};

  const tiers: HierarchyTier[] =
    Array.isArray(obj.tiers) && obj.tiers.length > 0
      ? (obj.tiers as HierarchyTier[])
      : defaults.tiers;

  const wings: HierarchyWing[] =
    Array.isArray(obj.wings) && obj.wings.length > 0
      ? (obj.wings as HierarchyWing[])
      : defaults.wings;

  let positions: HierarchyPosition[] = [];
  if (Array.isArray(obj.positions)) {
    const seenIds = new Set<string>();
    const parsed: HierarchyPosition[] = [];
    for (let i = 0; i < obj.positions.length; i++) {
      const item = sanitizePosition(obj.positions[i], tiers, i);
      if (!item) continue;
      let uniqueId = item.id;
      let suffix = 2;
      while (seenIds.has(uniqueId)) {
        uniqueId = `${item.id}-${suffix++}`;
      }
      seenIds.add(uniqueId);
      parsed.push({ ...item, id: uniqueId });
    }
    positions = parsed;
  }

  if (positions.length === 0) {
    positions = defaults.positions;
  }

  const graphed = recomputeGraph(positions);
  const requestedRoot = asString(rawMeta.rootId, defaults.meta.rootId);
  const rootId = graphed.some((p) => p.id === requestedRoot)
    ? requestedRoot
    : graphed[0].id;

  return {
    meta: {
      organization: asString(rawMeta.organization) || defaults.meta.organization,
      tagline: asString(rawMeta.tagline) || defaults.meta.tagline,
      instagram: asString(rawMeta.instagram) || defaults.meta.instagram,
      term: asString(rawMeta.term) || defaults.meta.term,
      rootId,
      totalPositions: graphed.length,
      source: asString(rawMeta.source) || defaults.meta.source,
      peopleCoverage: `${graphed.length} of ${graphed.length} officers active`,
    },
    tiers,
    wings,
    positions: graphed,
  };
}

export function buildPositionsById(
  positions: HierarchyPosition[]
): Record<string, HierarchyPosition> {
  return Object.fromEntries(positions.map((pos) => [pos.id, pos]));
}

export function createBlankOfficerTemplate(
  data: ChapterHierarchyData
): HierarchyPosition {
  const defaultManager =
    data.positions.find((p) => p.id === "vp-tech")?.id ??
    data.positions[0]?.id ??
    null;

  return {
    id: `member-${Date.now().toString(36)}`,
    title: "",
    shortTitle: "",
    name: "",
    picture: "",
    description: "",
    duties: [],
    rank: 4,
    tier: "Head",
    wing: "tech",
    department: "",
    icon: "cpu",
    nextInHierarchy: defaultManager,
    directReports: [],
    supersedes: [],
    chainOfCommand: [],
    peers: [],
    precedence: data.positions.length + 1,
    precededBy: data.positions[data.positions.length - 1]?.id ?? null,
    precedes: null,
    bio: "",
    contact: {
      email: "contact@acmuetnc.tech",
      phone: "",
      linkedin: "",
      instagram: "",
    },
    source: null,
  };
}
