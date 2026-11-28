// Pure formatting: no DOM, so the rules are testable without a browser.
import type { Cost, FloorResponse, Labeled, Lamp } from "./api.js";

/** The text of a labeled value; an unknown value is the word "unknown", never blank or zero. */
export function valueText(l: Labeled<string | number | boolean>): string {
  if (l.value === null) return "unknown";
  if (typeof l.value === "boolean") return l.value ? "yes" : "no";
  return String(l.value);
}

/** The provenance chip: the source, plus "estimate" when the value is an estimate. */
export function sourceText(l: Labeled<unknown>): string {
  return l.estimated ? l.source + ", estimate" : l.source;
}

/** Count against a limit. Unknown limits are said out loud, never treated as zero. */
export function againstLimit(count: number, limit: Labeled<number>): string {
  if (limit.value === null) return count + " / unknown limit";
  return count + " / " + limit.value;
}

export function isOver(count: number, over: boolean | null, limit: Labeled<number>): boolean {
  if (over !== null) return over;
  return limit.value !== null && count > limit.value;
}

/** Slot in a cost bar: null when either side is unknown, so nothing is drawn as zero. */
export function costProgress(cost: Cost): { actual: number; ceiling: number } | null {
  const actual = cost.actual.value;
  const ceiling = cost.ceiling.value;
  if (actual === null || ceiling === null || ceiling <= 0) return null;
  return { actual, ceiling };
}

/** Cost level as words, so colour is never the only signal. */
export function costLevelText(cost: Cost): string {
  const level = cost.level.value;
  if (level === null) return "level unknown";
  if (level === "over") return "over ceiling";
  if (level === "warn") return "near ceiling";
  return "within ceiling";
}

export function lampText(l: Labeled<Lamp>): string {
  return l.value === null ? "lamp unknown" : "lamp " + l.value;
}

export type ModeStatus = "available" | "unavailable" | "note";
export interface ModeRow {
  id: "now" | "replay" | "sample" | "whatIf";
  label: string;
  status: ModeStatus;
  detail: string;
}

/** The API says which views exist. A string is the API's own note, repeated verbatim: never re-worded. */
export function modeRows(modes: FloorResponse["view"]["modes"]): ModeRow[] {
  const one = (id: ModeRow["id"], label: string, raw: boolean | string): ModeRow => {
    if (raw === true) return { id, label, status: "available", detail: "available" };
    if (typeof raw === "string" && raw.length > 0) return { id, label, status: "note", detail: raw };
    return { id, label, status: "unavailable", detail: "not available" };
  };
  return [
    one("now", "Now", modes.now),
    one("replay", "Replay", modes.replay),
    one("sample", "Sample feed", modes.sample),
    one("whatIf", "What if", modes.whatIf),
  ];
}

export function orderIdsIn(stations: { id: string; orderIds: string[] }[]): Set<string> {
  const out = new Set<string>();
  for (const s of stations) for (const id of s.orderIds) out.add(id);
  return out;
}
