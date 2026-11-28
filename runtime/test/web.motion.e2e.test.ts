import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { fixture } from "./helpers.js";
import { launch, rendered, session, sleep, until, type Session } from "./browser.js";

let browser: Browser;
beforeAll(async () => {
  browser = await launch();
});
afterAll(async () => {
  await browser?.close();
});

interface FloorJson {
  stations: { id: string; orderIds: string[]; count: number }[];
  bins: { id: string; orderIds: string[] }[];
}

/** Serve the real floor until flip() is called, then the same floor with one order moved to another station. */
async function withFlip(s: Session) {
  let flipped = false;
  let floorRequests = 0;
  let movedId = "";
  await s.page.route("**/api/v1/floor", async (route) => {
    floorRequests += 1;
    let res;
    let body: FloorJson;
    try {
      res = await route.fetch();
      body = (await res.json()) as FloorJson;
    } catch {
      return; // the page closed while a poll was in flight
    }
    if (flipped) {
      const from = body.stations.find((st) => st.orderIds.length > 0);
      const to = body.stations.find((st) => st !== from);
      if (from && to) {
        movedId = from.orderIds.shift() ?? "";
        from.count = from.orderIds.length;
        to.orderIds.push(movedId);
        to.count = to.orderIds.length;
      }
    }
    await route.fulfill({ response: res, json: body }).catch(() => undefined);
  });
  return { flip: () => void (flipped = true), requests: () => floorRequests, moved: () => movedId };
}

const open = async (s: Session, query = "?pollMs=300"): Promise<void> => {
  await s.page.goto(s.base + "/ui/" + query);
  await rendered(s.page);
};
const running = (page: Page) => page.evaluate(() => document.getAnimations().length);
const changes = (page: Page) => page.$$eval("#changes li", (n) => n.map((x) => x.textContent ?? ""));
const startedLoop = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __flow: string[]; __props: string[]; __targets: string[] };
    w.__flow = [];
    w.__props = [];
    w.__targets = [];
    const belt = document.querySelector("#belt");
    if (belt) new MutationObserver(() => w.__flow.push(belt.getAttribute("data-flow") ?? "")).observe(belt, { attributes: true, attributeFilter: ["data-flow"] });
    const tick = () => {
      for (const a of document.getAnimations()) {
        const effect = a.effect as KeyframeEffect | null;
        for (const k of effect?.getKeyframes() ?? []) for (const p of Object.keys(k)) w.__props.push(p);
        const t = effect?.target as Element | null;
        if (t) w.__targets.push(t.id === "" ? t.tagName.toLowerCase() + "." + t.className.split(" ")[0] : "#" + t.id);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
const seen = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __flow: string[]; __props: string[]; __targets: string[] };
    return { __flow: w.__flow, __props: w.__props, __targets: w.__targets };
  });

describe("orders move only on a real change (G1)", () => {
  it("polls and draws nothing when nothing changed", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      const f = await withFlip(s);
      await open(s);
      await sleep(1500);
      expect(f.requests()).toBeGreaterThanOrEqual(3);
      expect(await changes(s.page)).toEqual([]);
      expect(await s.page.$$eval(".gliding", (n) => n.length)).toBe(0);
    } finally {
      await s.close();
    }
  });

  it("glides one order once, and says detected at, never happened at", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      const f = await withFlip(s);
      await open(s);
      await startedLoop(s.page);
      await sleep(700);
      f.flip();
      await until(async () => (await changes(s.page)).length === 1, "one change entry");
      await sleep(1200);
      const entries = await changes(s.page);
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatch(new RegExp("^" + f.moved() + " moved from .+ to .+, detected at \\d\\d:\\d\\d:\\d\\d$"));
      expect(entries[0]).not.toMatch(/happened/i);
      const where = await s.page.$eval('[data-order-id="' + f.moved() + '"]', (n) => n.closest("[data-station]")?.getAttribute("data-station") ?? "");
      expect(where).not.toBe("");
      expect(await s.page.$eval("#changes", (n) => n.getAttribute("aria-live"))).toBe("polite");
      const flow = (await seen(s.page)).__flow;
      expect(flow).toContain("true");
      expect(flow.at(-1)).toBe("false");
    } finally {
      await s.close();
    }
  });
});

describe("Full, Calm and Off (G2)", () => {
  it("defaults to Full, persists the choice in one versioned key, and Off beats everything on reload", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      await open(s, "");
      expect(await s.page.$eval("html", (n) => n.getAttribute("data-motion"))).toBe("full");
      expect(await s.page.$eval("#motion-setting", (n) => (n as HTMLSelectElement).value)).toBe("full");
      expect(await s.page.evaluate(() => localStorage.length)).toBe(0);
      await s.page.selectOption("#motion-setting", "calm");
      expect(await s.page.evaluate(() => localStorage.getItem("loom.motion.v1"))).toBe("calm");
      expect(await s.page.evaluate(() => localStorage.length)).toBe(1);
      await s.page.reload();
      await rendered(s.page);
      expect(await s.page.$eval("html", (n) => n.getAttribute("data-motion"))).toBe("calm");
      await s.page.selectOption("#motion-setting", "off");
      await s.page.reload();
      await rendered(s.page);
      expect(await s.page.$eval("html", (n) => n.getAttribute("data-motion"))).toBe("off");
      expect((await s.page.context().cookies()).length).toBe(0);
    } finally {
      await s.close();
    }
  });

  it("leaves no running animation or transition under Off, even when a real move is detected", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      const f = await withFlip(s);
      await s.page.addInitScript(() => localStorage.setItem("loom.motion.v1", "off"));
      await open(s);
      await startedLoop(s.page);
      expect(await running(s.page)).toBe(0);
      f.flip();
      await until(async () => (await changes(s.page)).length === 1, "the move is still announced in text");
      await sleep(400);
      expect(await running(s.page)).toBe(0);
      const seenNow = await seen(s.page);
      expect(seenNow.__targets).toEqual([]);
      const styles = await s.page.evaluate(() =>
        [...document.querySelectorAll("*")].flatMap((n) => {
          const c = getComputedStyle(n);
          return c.animationName !== "none" || c.transitionDuration.split(",").some((d) => d.trim() !== "0s") ? [n.tagName + "." + n.className] : [];
        }),
      );
      expect(styles).toEqual([]);
    } finally {
      await s.close();
    }
  });

  it("treats the system reduce-motion preference as Calm: no loop, no transition, nothing running after a move", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core", { reducedMotion: "reduce" });
    try {
      const f = await withFlip(s);
      await open(s);
      await startedLoop(s.page);
      expect(await s.page.$eval("html", (n) => n.getAttribute("data-motion"))).toBe("calm");
      expect(await s.page.$eval('#motion-setting option[value="full"]', (n) => (n as HTMLOptionElement).disabled)).toBe(true);
      await sleep(600);
      expect(await running(s.page)).toBe(0);
      f.flip();
      await until(async () => (await changes(s.page)).length === 1, "the move is announced");
      await sleep(900);
      expect(await running(s.page)).toBe(0);
      const seenNow = await seen(s.page);
      expect(seenNow.__flow).toEqual([]);
      expect(seenNow.__props.filter((p) => p === "transform")).toEqual([]);
      const styles = await s.page.evaluate(() =>
        [...document.querySelectorAll("*")].flatMap((n) => {
          const c = getComputedStyle(n);
          return c.animationName !== "none" || c.transitionDuration.split(",").some((d) => d.trim() !== "0s") ? [n.tagName + "." + n.className] : [];
        }),
      );
      expect(styles).toEqual([]);
    } finally {
      await s.close();
    }
  });

  it("Calm removes continuous loops: no lamp breathing, no belt flow", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      const f = await withFlip(s);
      await s.page.addInitScript(() => localStorage.setItem("loom.motion.v1", "calm"));
      await open(s);
      await startedLoop(s.page);
      f.flip();
      await until(async () => (await changes(s.page)).length === 1, "the move is announced");
      await sleep(900);
      const infinite = await s.page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations === Infinity).length);
      expect(infinite).toBe(0);
      expect((await seen(s.page)).__flow).toEqual([]);
    } finally {
      await s.close();
    }
  });
});

describe("only transform and opacity, and a hidden tab stops (G3)", () => {
  it("animates nothing but transform and opacity in a Full run with a real move", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      const f = await withFlip(s);
      await open(s);
      await startedLoop(s.page);
      f.flip();
      await until(async () => (await changes(s.page)).length === 1, "the move is announced");
      await sleep(1000);
      const props = new Set((await seen(s.page)).__props);
      expect(props.size).toBeGreaterThan(0);
      for (const p of props) expect(["opacity", "transform", "offset", "easing", "composite", "computedOffset"], p).toContain(p);
    } finally {
      await s.close();
    }
  });

  it("stops polling and cancels animations while hidden, and resumes when visible", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      const f = await withFlip(s);
      await open(s);
      await sleep(400);
      await s.page.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await sleep(400);
      expect(await s.page.$eval("html", (n) => n.getAttribute("data-hidden"))).toBe("true");
      const before = f.requests();
      await sleep(1500);
      expect(f.requests()).toBe(before);
      expect(await running(s.page)).toBe(0);
      await s.page.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await until(async () => f.requests() > before, "polling resumes");
    } finally {
      await s.close();
    }
  });

  it("flashes no faster than 3 times a second: every running loop has a period of at least 333 ms", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      await open(s);
      await sleep(600);
      const periods = await s.page.evaluate(() => document.getAnimations().map((a) => Number(a.effect?.getComputedTiming().duration ?? 0)));
      for (const p of periods) expect(p).toBeGreaterThanOrEqual(333);
    } finally {
      await s.close();
    }
  });
});

describe("presence is not throughput, and nothing is simulated (G4)", () => {
  it("at rest in Full, only lamps loop; the belt is still and nothing is moving", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      await open(s);
      await sleep(1500);
      await startedLoop(s.page);
      await sleep(800);
      const seenNow = await seen(s.page);
      expect(seenNow.__flow).toEqual([]);
      expect(await s.page.$eval("#belt", (n) => n.getAttribute("data-flow"))).toBe("false");
      expect(await s.page.$eval("#belt i", (n) => getComputedStyle(n).animationName)).toBe("none");
      expect(await s.page.$$eval(".gliding", (n) => n.length)).toBe(0);
      for (const t of seenNow.__targets) expect(t, "only lamps loop at rest").toMatch(/\.lamp$/);
    } finally {
      await s.close();
    }
  });

  it("has no simulated feed: none drawn, none switched on, and the page says so", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      await open(s);
      expect(await s.page.$$eval("[data-simulated], .badge-sim", (n) => n.length)).toBe(0);
      expect(await s.page.$eval("body", (n) => n.textContent ?? "")).not.toMatch(/Simulated live feed/);
    } finally {
      await s.close();
    }
  });

  it("adds no inline style or handler attribute while animating", async () => {
    const s = await session(browser, fixture("loom-core-annotated"), "loom-core");
    try {
      const f = await withFlip(s);
      await open(s);
      f.flip();
      await until(async () => (await changes(s.page)).length === 1, "the move is announced");
      const attrs = await s.page.evaluate(() => [...document.querySelectorAll("*")].filter((n) => n.hasAttribute("style") || [...n.attributes].some((a) => /^on/i.test(a.name))).length);
      expect(attrs).toBe(0);
    } finally {
      await s.close();
    }
  });
});
