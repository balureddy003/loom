// Turns two successive API snapshots into real moves. Pure: no DOM, no clock of its own.
// A move exists only when an order was in one place in the previous snapshot and is in another now.
import type { FloorResponse } from "./api.js";

export interface Move {
  id: string;
  from: string;
  to: string;
}

/** Order id to the id of the station, bin or "unplaced" that holds it. */
export function locations(floor: FloorResponse): Map<string, string> {
  const out = new Map<string, string>();
  for (const s of floor.stations) for (const id of s.orderIds) out.set(id, s.id);
  for (const b of floor.bins) for (const id of b.orderIds) out.set(id, b.id);
  for (const id of floor.unplaced.orderIds) out.set(id, "unplaced");
  return out;
}

/** Display names for every place an order can be, keyed by the same ids as locations(). */
export function placeNames(floor: FloorResponse): Map<string, string> {
  const out = new Map<string, string>([["unplaced", "Unplaced"]]);
  for (const s of floor.stations) out.set(s.id, s.name);
  for (const b of floor.bins) out.set(b.id, b.label);
  return out;
}

/** Orders present in both snapshots whose place differs. New and removed orders are not moves. */
export function diffMoves(prev: Map<string, string>, next: Map<string, string>): Move[] {
  const moves: Move[] = [];
  for (const [id, to] of next) {
    const from = prev.get(id);
    if (from !== undefined && from !== to) moves.push({ id, from, to });
  }
  return moves;
}

const two = (n: number): string => String(n).padStart(2, "0");

/** The client's wall clock, HH:MM:SS. The API is a snapshot, so this is when the change was seen, not when it occurred. */
export const clockText = (d: Date): string => two(d.getHours()) + ":" + two(d.getMinutes()) + ":" + two(d.getSeconds());

/** Text for the aria-live region. It says "detected at" because a poll can only claim when it noticed. */
export const describeMove = (m: Move, at: Date): string => m.id + " moved from " + m.from + " to " + m.to + ", detected at " + clockText(at);
