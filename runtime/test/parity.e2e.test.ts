// Parity with docs/prototype/control-tower.html, the deterministic half: data parity, a DOM-structure signature,
// computed styles and the written deviations list. Screenshots are platform-specific and live in shots.shots.ts.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Browser, Page } from "playwright";
import { fixture, repoRoot, runtimeDir } from "./helpers.js";
import { launch, rendered, session } from "./browser.js";

let browser: Browser;
beforeAll(async () => {
  browser = await launch();
});
afterAll(async () => {
  await browser?.close();
});

const prototypeHtml = readFileSync(join(repoRoot, "docs/prototype/control-tower.html"), "utf8");
const deviationsPath = join(repoRoot, "docs/releases/ord_000012-deviations.md");
const signaturePath = join(runtimeDir, "test/__signatures__/floor.json");

interface ProtoStation {
  id: string;
  name: string;
  limit: number;
  workCenter: string;
  kind: "agent" | "human";
}
interface ProtoOrder {
  id: string;
  title: string;
}
const proto = JSON.parse(/var D=(\{.*\});\n/.exec(prototypeHtml)?.[1] ?? "null") as { stations: ProtoStation[]; orders: ProtoOrder[] } | null;

interface ApiFloor {
  stations: { id: string; name: string; workCenter: string | null; workerKind: string | null; limit: { value: number | null } }[];
}

describe("data parity: the page shows what the prototype was fed (G5, way 1)", () => {
  it("reads the prototype's data block", () => {
    expect(proto?.stations.length).toBeGreaterThan(0);
  });

  it("has the same stations, names, limits, work centers and worker kinds as the prototype", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      const api = (await (await fetch(s.base + "/api/v1/floor")).json()) as ApiFloor;
      expect(api.stations.map((st) => ({ id: st.id, name: st.name, limit: st.limit.value, workCenter: st.workCenter, kind: st.workerKind }))).toEqual(
        (proto?.stations ?? []).map((st) => ({ id: st.id, name: st.name, limit: st.limit, workCenter: st.workCenter, kind: st.kind })),
      );
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const heads = await s.page.$$eval("#stations [data-station] h3", (n) => n.map((h) => h.firstElementChild?.nextSibling?.textContent ?? h.textContent ?? ""));
      expect(heads).toEqual((proto?.stations ?? []).map((st) => st.name));
    } finally {
      await s.close();
    }
  });

  it("gives every prototype order the same title as the API, where the order still exists", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      const api = (await (await fetch(s.base + "/api/v1/orders")).json()) as { orders: { id: string; title: { value: string | null } }[] };
      const byId = new Map(api.orders.map((o) => [o.id, o.title.value]));
      const shared = (proto?.orders ?? []).filter((o) => byId.has(o.id));
      expect(shared.length).toBeGreaterThan(0);
      // Titles drift as orders are edited. A drift is allowed only when the deviations list names the order.
      const drifted = shared.filter((o) => byId.get(o.id) !== o.title).map((o) => o.id);
      const doc = existsSync(deviationsPath) ? readFileSync(deviationsPath, "utf8") : "";
      for (const id of drifted) expect(doc, id + " has a different title from the prototype and the deviations list does not say so").toContain(id);
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      for (const o of shared) expect(await s.page.$$eval('[data-order-id="' + o.id + '"]', (n) => n.length), o.id).toBeGreaterThan(0);
    } finally {
      await s.close();
    }
  });
});

const sha = (text: string): string => createHash("sha256").update(text).digest("hex").slice(0, 16);

/** Region name to its outline (tag.classes with counts), a structure hash (tags, classes, attribute names) and a text hash. */
async function signature(page: Page): Promise<Record<string, { outline: Record<string, number>; structure: string; text: string }>> {
  const raw = await page.evaluate(() => {
    const regions: Record<string, string> = { header: "header.top", modes: "#modes", floor: "#floor", bins: "#bins-section", needs: "#needs", cost: "#cost", drawer: "#drawer" };
    const out: Record<string, { nodes: string[]; text: string }> = {};
    for (const [name, selector] of Object.entries(regions)) {
      const root = document.querySelector(selector);
      const nodes: string[] = [];
      for (const n of root ? [root, ...root.querySelectorAll("*")] : []) {
        const attrs = [...n.attributes].map((a) => a.name).filter((a) => a !== "class").sort();
        nodes.push(n.tagName.toLowerCase() + "." + [...n.classList].join(".") + "[" + attrs.join(",") + "]");
      }
      out[name] = { nodes, text: (root?.textContent ?? "").replace(/\s+/g, " ").trim() };
    }
    return out;
  });
  return Object.fromEntries(
    Object.entries(raw).map(([name, r]) => {
      const outline: Record<string, number> = {};
      for (const n of r.nodes) outline[n.replace(/\[.*$/, "")] = (outline[n.replace(/\[.*$/, "")] ?? 0) + 1;
      return [name, { outline: Object.fromEntries(Object.entries(outline).sort()), structure: sha(r.nodes.join("|")), text: sha(r.text) }];
    }),
  );
}

describe("DOM-structure signature (G5, way 2)", () => {
  it("matches the committed signature of the settled floor (UPDATE_SIGNATURE=1 rewrites it)", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      await s.page.addInitScript(() => localStorage.setItem("loom.motion.v1", "off"));
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const sig = await signature(s.page);
      if (process.env.UPDATE_SIGNATURE === "1" || !existsSync(signaturePath)) writeFileSync(signaturePath, JSON.stringify(sig, null, 2) + "\n");
      expect(sig).toEqual(JSON.parse(readFileSync(signaturePath, "utf8")));
    } finally {
      await s.close();
    }
  });
});

describe("computed styles with animations off, at 1180 and 390 pixels (G5, way 3, deterministic half)", () => {
  for (const [width, columns] of [[1180, "multi"], [390, "single"]] as const) {
    it("lays out at " + width + " pixels without horizontal scroll, with " + columns + " station column(s), and nothing animating", async () => {
      const s = await session(browser, fixture("loom-core-annotated"), "loom-core", { viewport: { width, height: 900 } });
      try {
        await s.page.addInitScript(() => localStorage.setItem("loom.motion.v1", "off"));
        await s.page.goto(s.base + "/ui/");
        await rendered(s.page);
        const m = await s.page.evaluate(() => {
          const cols = getComputedStyle(document.querySelector("#stations") as Element).gridTemplateColumns.split(" ").length;
          return { cols, overflow: document.documentElement.scrollWidth > window.innerWidth, animating: document.getAnimations().length };
        });
        expect(m.overflow).toBe(false);
        expect(m.animating).toBe(0);
        if (columns === "single") expect(m.cols).toBe(1);
        else expect(m.cols).toBeGreaterThan(1);
      } finally {
        await s.close();
      }
    });
  }
});

describe("the deviations list (G5, way 4)", () => {
  const text = existsSync(deviationsPath) ? readFileSync(deviationsPath, "utf8") : "";
  it("exists and gives a reason for every row", () => {
    expect(text).not.toBe("");
    const rows = text.split("\n").filter((l) => /^\|/.test(l) && !/^\|[-| ]+\|$/.test(l) && !/^\| *Area/.test(l));
    expect(rows.length).toBeGreaterThan(5);
    for (const r of rows) expect(r.split("|").filter((c) => c.trim() !== "").length, r).toBeGreaterThanOrEqual(4);
  });
  it("names every section heading that exists on only one side", () => {
    const protoHeads = [...prototypeHtml.matchAll(/<h2 id="h-[a-z]+">([^<]+)<\/h2>/g)].map((m) => m[1] ?? "");
    const pageHeads = [...readFileSync(join(runtimeDir, "web/index.html"), "utf8").matchAll(/<h2 id="[a-z-]+">([^<]+)<\/h2>/g)].map((m) => m[1] ?? "");
    expect(protoHeads.length).toBeGreaterThan(0);
    for (const h of [...protoHeads.filter((x) => !pageHeads.includes(x)), ...pageHeads.filter((x) => !protoHeads.includes(x))]) {
      expect(text, "heading '" + h + "' is missing from the deviations list").toContain(h);
    }
  });
});
