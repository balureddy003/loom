import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runtimeDir } from "./helpers.js";
import { ANIMATIONS, DEFAULT_POLL_MS, MOTION_KEY, SIMULATED_FEED_DEFAULT, CALM_MS, clampPollMs, effectiveLevel, parseLevel, readStored } from "../web/src/motion.js";
import { clockText, describeMove, diffMoves, locations } from "../web/src/diff.js";
import type { FloorResponse } from "../web/src/api.js";

const css = readFileSync(join(runtimeDir, "web/app.css"), "utf8");

describe("motion settings (G2)", () => {
  it("defaults to Full when the system has no reduce-motion preference", () => {
    expect(effectiveLevel(null, false)).toBe("full");
  });
  it("reduce-motion forces Calm, even over a stored Full; Off always means none", () => {
    expect(effectiveLevel(null, true)).toBe("calm");
    expect(effectiveLevel("full", true)).toBe("calm");
    expect(effectiveLevel("off", true)).toBe("off");
    expect(effectiveLevel("off", false)).toBe("off");
    expect(effectiveLevel("calm", false)).toBe("calm");
  });
  it("stores one versioned key and ignores junk", () => {
    expect(MOTION_KEY).toBe("loom.motion.v1");
    expect(parseLevel("calm")).toBe("calm");
    expect(parseLevel("loud")).toBeNull();
    expect(parseLevel(null)).toBeNull();
    expect(readStored({ getItem: () => "off" })).toBe("off");
    expect(readStored({ getItem: () => { throw new Error("denied"); } })).toBeNull();
  });
  it("polls every 5 seconds by default and clamps the parameter", () => {
    expect(DEFAULT_POLL_MS).toBe(5000);
    expect(clampPollMs(null)).toBe(5000);
    expect(clampPollMs("abc")).toBe(5000);
    expect(clampPollMs("100")).toBe(250);
    expect(clampPollMs("999999")).toBe(60000);
    expect(clampPollMs("300")).toBe(300);
  });
});

describe("only transform and opacity animate; no cycle under 333 ms (G3)", () => {
  const allowed = new Set(["opacity", "transform", "offset", "easing"]);
  it("limits every scripted keyframe to transform and opacity", () => {
    for (const a of ANIMATIONS) for (const frame of a.keyframes) for (const key of Object.keys(frame)) expect(allowed.has(key), `${a.name}: ${key}`).toBe(true);
  });
  it("keeps every scripted duration at 333 ms or more", () => {
    for (const a of ANIMATIONS) expect(a.durationMs, a.name).toBeGreaterThanOrEqual(333);
    expect(CALM_MS).toBeGreaterThanOrEqual(333);
  });
  it("limits every CSS @keyframes block to transform and opacity", () => {
    const blocks = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})+)\s*\}/g)];
    expect(blocks.length).toBeGreaterThan(0);
    for (const [, name, body] of blocks) {
      for (const decl of [...(body ?? "").matchAll(/\{([^{}]*)\}/g)].flatMap((m) => (m[1] ?? "").split(";"))) {
        const prop = decl.split(":")[0]?.trim();
        if (prop) expect(["transform", "opacity"], `${name}: ${prop}`).toContain(prop);
      }
    }
  });
  it("limits every transition to transform and opacity", () => {
    for (const m of css.matchAll(/transition\s*:\s*([^;}]*)/g)) {
      const value = m[1] ?? "";
      if (/^\s*none\b/.test(value)) continue;
      for (const part of value.split(",")) expect(["transform", "opacity"], value).toContain(part.trim().split(/\s+/)[0]);
    }
  });
  it("never runs a CSS animation faster than 333 ms", () => {
    for (const m of css.matchAll(/animation\s*:\s*([^;}]*)/g)) {
      const value = m[1] ?? "";
      if (/^\s*none\b/.test(value)) continue;
      const t = value.match(/(\d*\.?\d+)(ms|s)\b/);
      expect(t, value).not.toBeNull();
      const ms = Number(t?.[1]) * (t?.[2] === "s" ? 1000 : 1);
      expect(ms, value).toBeGreaterThanOrEqual(333);
    }
  });
});

describe("presence never implies throughput (G4)", () => {
  it("keeps the simulated feed off by default", () => {
    expect(SIMULATED_FEED_DEFAULT).toBe(false);
  });
  it("tags every animation as real or presence, and only a move is real", () => {
    for (const a of ANIMATIONS) expect(["real", "presence"]).toContain(a.source);
    expect(ANIMATIONS.filter((a) => a.source === "real").map((a) => a.name)).toEqual(["glide"]);
  });
});

const floor = (placement: Record<string, string[]>): FloorResponse =>
  ({
    stations: Object.entries(placement).map(([id, orderIds]) => ({ id, name: id.toUpperCase(), orderIds })),
    bins: [{ id: "inbox", label: "Inbox", orderIds: [] }],
    unplaced: { count: 0, orderIds: [] },
  }) as unknown as FloorResponse;

describe("motion comes only from real diffs (G1)", () => {
  it("finds no move when two snapshots are the same", () => {
    const a = floor({ plan: ["o1"], build: ["o2"] });
    expect(diffMoves(locations(a), locations(floor({ plan: ["o1"], build: ["o2"] })))).toEqual([]);
  });
  it("finds exactly the orders whose station changed, not new or removed ones", () => {
    const prev = locations(floor({ plan: ["o1", "o3"], build: ["o2"] }));
    const next = locations(floor({ plan: ["o3"], build: ["o1", "o4"] }));
    const moves = diffMoves(prev, next);
    expect(moves).toEqual([{ id: "o1", from: "plan", to: "build" }]);
  });
  it("says detected at, with the client clock, and never happened at", () => {
    const text = describeMove({ id: "o1", from: "Plan", to: "Build" }, new Date(2026, 10, 28, 9, 5, 3));
    expect(text).toBe("o1 moved from Plan to Build, detected at 09:05:03");
    expect(text).not.toMatch(/happened/i);
    expect(clockText(new Date(2026, 10, 28, 23, 59, 9))).toBe("23:59:09");
  });
});
