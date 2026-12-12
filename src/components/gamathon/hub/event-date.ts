import type { GamathonEventInfo } from "@/data/events";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function ordinal(day: number): string {
  if (day % 100 >= 11 && day % 100 <= 13) return "th";
  return ["th", "st", "nd", "rd"][day % 10] ?? "th";
}

/** Splits the admin-configured event date into the pieces the artwork sets separately. */
export function getEventDateParts(eventInfo: GamathonEventInfo) {
  const match = eventInfo.targetIso.match(/^\d{4}-(\d{2})-(\d{2})/);
  if (!match) return null;
  const day = Number(match[2]);
  return {
    day,
    suffix: ordinal(day),
    month: MONTHS[Number(match[1]) - 1] ?? "",
    time: eventInfo.dateLabel.split(" · ")[1] ?? "",
  };
}
