import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runtimeDir } from "./helpers.js";
import { againstLimit, costLevelText, costProgress, isOver, lampText, modeRows, sourceText, valueText } from "../web/src/format.js";
import type { Cost, Labeled, Lamp } from "../web/src/api.js";

const labeled = <T,>(value: T | null, source: Labeled<unknown>["source"], estimated = false): Labeled<T> => ({ value, source, asOf: null, estimated });
const cost = (actual: number | null, ceiling: number | null, level: "ok" | "warn" | "over" | null): Cost => ({
  actual: labeled(actual, actual === null ? "unknown" : "file"),
  ceiling: labeled(ceiling, ceiling === null ? "unknown" : "file"),
  ratio: labeled<number>(null, "unknown"),
  level: labeled(level, level === null ? "unknown" : "derived"),
});

describe("an unknown value is said, never shown as zero or blank", () => {
  it("renders the word unknown", () => {
    expect(valueText(labeled<string>(null, "unknown"))).toBe("unknown");
    expect(valueText(labeled("", "file"))).toBe("");
    expect(valueText(labeled(0, "file"))).toBe("0");
    expect(valueText(labeled(false, "file"))).toBe("no");
  });

  it("names the source, and marks estimates", () => {
    expect(sourceText(labeled(1, "derived"))).toBe("derived");
    expect(sourceText(labeled(1, "annotation", true))).toBe("annotation, estimate");
    expect(sourceText(labeled<string>(null, "unknown"))).toBe("unknown");
  });

  it("does not draw a cost bar when either side is unknown or the ceiling is zero", () => {
    expect(costProgress(cost(null, 4, null))).toBeNull();
    expect(costProgress(cost(1, null, null))).toBeNull();
    expect(costProgress(cost(1, 0, null))).toBeNull();
    expect(costProgress(cost(2, 4, "ok"))).toEqual({ actual: 2, ceiling: 4 });
  });
});

describe("limits are words, so colour is never the only signal", () => {
  it("says an unknown limit out loud", () => {
    expect(againstLimit(3, labeled<number>(null, "unknown"))).toBe("3 / unknown limit");
    expect(againstLimit(3, labeled(2, "file"))).toBe("3 / 2");
  });

  it("reads over/within from the API, falling back to the numbers", () => {
    expect(isOver(3, null, labeled(2, "file"))).toBe(true);
    expect(isOver(1, null, labeled(2, "file"))).toBe(false);
    expect(isOver(3, null, labeled<number>(null, "unknown"))).toBe(false);
    expect(isOver(0, true, labeled(9, "file"))).toBe(true);
  });

  it("names the cost level and the lamp", () => {
    expect(costLevelText(cost(1, 1, "over"))).toBe("over ceiling");
    expect(costLevelText(cost(1, 1, "warn"))).toBe("near ceiling");
    expect(costLevelText(cost(1, 1, "ok"))).toBe("within ceiling");
    expect(costLevelText(cost(null, null, null))).toBe("level unknown");
    expect(lampText(labeled("go", "derived"))).toBe("lamp go");
    expect(lampText(labeled<Lamp>(null, "unknown"))).toBe("lamp unknown");
  });
});

describe("views the API does not offer keep the API's own reason", () => {
  it("lists all four modes honestly", () => {
    const rows = modeRows({ now: true, replay: "auto", sample: false, whatIf: false });
    expect(rows.map((r) => r.id)).toEqual(["now", "replay", "sample", "whatIf"]);
    expect(rows[0]).toMatchObject({ status: "available", detail: "available" });
    expect(rows[1]).toMatchObject({ status: "note", detail: "auto" });
    expect(rows[2]).toMatchObject({ status: "unavailable", detail: "not available" });
    expect(rows[3]?.status).toBe("unavailable");
  });
});

describe("the interface sources hold no factory or station name", () => {
  const dir = join(runtimeDir, "web");
  const sources = ["src/api.ts", "src/format.ts", "src/ui.ts", "src/main.ts", "index.html"].map((f) => readFileSync(join(dir, f), "utf8"));

  it("never names a factory", () => {
    for (const text of sources) {
      expect(text).not.toContain("loom-core");
      expect(text).not.toContain("factory-b");
    }
  });

  it("never quotes a station id", () => {
    for (const text of sources) expect(text).not.toMatch(/["'`](plan|design|build|inspect|package|release|service)["'`]/);
  });

  it("has no markup injection and no inline handlers", () => {
    for (const text of sources) {
      for (const banned of ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval(", "new Function"]) expect(text, banned).not.toContain(banned);
      expect(text).not.toMatch(/\son[a-z]+\s*=\s*["']/);
    }
  });
});
