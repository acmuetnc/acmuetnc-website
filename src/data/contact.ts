import { positionsById, type HierarchyPosition } from "./hierarchy";
import { buildPositionsById } from "@/lib/hierarchy-config-types";

export const CHAPTER_CONTACT_EMAIL = "contact@acmuetnc.tech";
export const UET_NEW_CAMPUS_LABEL = "UET New Campus (KSK)";

export type ContactTopicId =
  | "general"
  | "gamathon"
  | "sponsorship"
  | "workshops"
  | "brand";

export interface ContactTopicMeta {
  id: ContactTopicId;
  label: string;
  routedDesk: string;
  officerId: string;
  scopeSummary: string;
  responseNote: string;
}

export const CONTACT_TOPICS: ContactTopicMeta[] = [
  {
    id: "general",
    label: "General & Membership",
    routedDesk: "General Secretary Desk (Muhammad Junaid)",
    officerId: "general-secretary",
    scopeSummary:
      "Student chapter membership, official university letters, and general society inquiries.",
    responseNote: "Handled by the Executive Council secretariat.",
  },
  {
    id: "gamathon",
    label: "Gamathon & Registration",
    routedDesk: "Event Operations Desk (Husnain)",
    officerId: "director-event-operations",
    scopeSummary:
      "Bracket scheduling, Inter-University PUBG squad verification, and payment queries.",
    responseNote: "Prioritized during tournament registration windows.",
  },
  {
    id: "sponsorship",
    label: "Sponsorship & PR",
    routedDesk: "PR & Sponsorship Desk (Abdullah Amir)",
    officerId: "head-pr-sponsorship",
    scopeSummary:
      "Corporate sponsorships, prize-pool partnerships, community stalls, and university outreach.",
    responseNote: "Includes partner deck and campus visibility packages.",
  },
  {
    id: "workshops",
    label: "Workshops & Speakers",
    routedDesk: "Tech Wing Workshops Desk",
    officerId: "head-workshops",
    scopeSummary:
      "Guest tech talks, hands-on engineering lab sessions, and hackathon judging mentorship.",
    responseNote: "Coordinated with ACM Tech Wing leads.",
  },
  {
    id: "brand",
    label: "Brand & Press Approval",
    routedDesk: "Brand & Visual Design Desk (Ashna Sami Butt)",
    officerId: "head-brand-visual-design",
    scopeSummary:
      "Co-branded sponsor banners, press photography, and official ACM UET NC logo clearance.",
    responseNote: "Pairs directly with assets on the Brand Kit page.",
  },
];

export const CONTACT_TOPICS_BY_ID: Record<ContactTopicId, ContactTopicMeta> =
  Object.fromEntries(
    CONTACT_TOPICS.map((topic) => [topic.id, topic])
  ) as Record<ContactTopicId, ContactTopicMeta>;

export interface ContactOfficerPoint {
  officer: HierarchyPosition;
  contactScope: string;
}

const KEY_CONTACT_SPECS: { id: string; contactScope: string }[] = [
  {
    id: "president",
    contactScope:
      "Chapter direction, university liaison, and strategic partnerships.",
  },
  {
    id: "general-secretary",
    contactScope:
      "Official correspondence, permissions, and membership records.",
  },
  {
    id: "treasurer",
    contactScope:
      "Payment verification, fee receipts, and tournament disbursements.",
  },
  {
    id: "director-event-operations",
    contactScope:
      "Gamathon schedules, match lobbies, and on-ground event logistics.",
  },
  {
    id: "director-marketing",
    contactScope:
      "Marketing campaigns, public relations, and external society outreach.",
  },
  {
    id: "head-pr-sponsorship",
    contactScope:
      "Corporate sponsorships, inter-university outreach, and media partners.",
  },
  {
    id: "head-brand-visual-design",
    contactScope:
      "Brand guidelines, official logo approvals, and event visual design.",
  },
];

export function resolveContactTopicDesk(
  topic: ContactTopicMeta,
  positionsMap: Record<string, HierarchyPosition>
): string {
  const officer = positionsMap[topic.officerId];
  const baseDesk = topic.routedDesk.replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!officer?.name) return topic.routedDesk;
  return `${baseDesk} (${officer.name})`;
}

export function buildKeyContactOfficers(
  positions: HierarchyPosition[]
): ContactOfficerPoint[] {
  const byId = buildPositionsById(positions);
  return KEY_CONTACT_SPECS.map((spec) => {
    const officer = byId[spec.id];
    if (!officer) return null;
    return {
      officer,
      contactScope: spec.contactScope,
    };
  }).filter((item): item is ContactOfficerPoint => Boolean(item));
}

export const KEY_CONTACT_OFFICERS: ContactOfficerPoint[] = KEY_CONTACT_SPECS.map(
  (spec) => {
    const officer = positionsById[spec.id];
    if (!officer) return null;
    return {
      officer,
      contactScope: spec.contactScope,
    };
  }
).filter((item): item is ContactOfficerPoint => Boolean(item));
