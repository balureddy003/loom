import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { buildServer } from "../src/api/server.js";
import { fixture } from "./helpers.js";

const NOW = new Date("2026-11-28T12:00:00Z");
let browser: Browser;

/**
 * Playwright pins one browser build. An offline machine may already hold another, so fall back to the newest
 * build in the Playwright cache (or PLAYWRIGHT_CHROMIUM). Run "npx playwright install chromium" to pin the
 * expected one instead.
 */
function localChromium(): string | undefined {
  if (process.env.PLAYWRIGHT_CHROMIUM && existsSync(process.env.PLAYWRIGHT_CHROMIUM)) return process.env.PLAYWRIGHT_CHROMIUM;
  const caches = [join(homedir(), "Library/Caches/ms-playwright"), join(homedir(), ".cache/ms-playwright")];
  for (const cache of caches) {
    if (!existsSync(cache)) continue;
    for (const build of readdirSync(cache).filter((n) => n.startsWith("chromium_headless_shell-")).sort().reverse()) {
      for (const plat of ["chrome-headless-shell-mac-arm64", "chrome-headless-shell-mac-x64", "chrome-headless-shell-linux64", "chrome-headless-shell-win64"]) {
        const exe = join(cache, build, plat, plat.includes("win") ? "chrome-headless-shell.exe" : "chrome-headless-shell");
        if (existsSync(exe)) return exe;
      }
    }
  }
  // A newer, headed build is enough: Playwright runs it with its own headless flags.
  const pinned = chromium.executablePath();
  return existsSync(pinned) ? pinned : undefined;
}

interface Session {
  page: Page;
  base: string;
  close: () => Promise<void>;
}

async function session(root: string, factory: string, width = 1280): Promise<Session> {
  const { app } = buildServer({ root, factory, now: () => NOW });
  const base = await app.listen({ host: "127.0.0.1", port: 0 });
  // axe-core needs the page's own context, so make it explicitly instead of using browser.newPage().
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  return {
    page,
    base,
    close: async () => {
      await page.close();
      await context.close();
      await app.close();
    },
  };
}

const json = async <T,>(url: string): Promise<T> => (await fetch(url)).json() as Promise<T>;
const rendered = (page: Page) => page.waitForFunction(() => document.querySelectorAll("#stations .station").length > 0);

/** Poll until a condition holds; a locator has no auto-waiting matchers outside @playwright/test. */
async function until(check: () => Promise<boolean>, what: string, ms = 5000): Promise<void> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("timed out waiting for: " + what);
}
const drawerOpen = (page: Page): Promise<boolean> => page.locator("#drawer").evaluate((n) => n.hasAttribute("open"));
const drawerClosed = (page: Page): Promise<boolean> => page.locator("#drawer").evaluate((n) => !n.hasAttribute("open"));

beforeAll(async () => {
  browser = await chromium.launch({ executablePath: localChromium() });
});
afterAll(async () => {
  await browser?.close();
});

describe("the static factory floor (acceptance gates C1, C2, C3)", () => {
  it("draws the stations and orders the API reports, in factory order", async () => {
    const s = await session(fixture("loom-core-annotated"), "loom-core");
    try {
      const floor = await json<{ stations: { id: string; orderIds: string[] }[]; bins: { id: string; orderIds: string[] }[] }>(s.base + "/api/v1/floor");
      const all = await json<{ orders: { id: string }[] }>(s.base + "/api/v1/orders");
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const ids = await s.page.$$eval("#stations [data-station]", (nodes) => nodes.map((n) => n.getAttribute("data-station")));
      expect(ids).toEqual(floor.stations.map((st) => st.id));
      const cards = await s.page.$$eval("#stations .order", (nodes) => nodes.map((n) => n.getAttribute("data-order-id") ?? ""));
      expect(cards.sort()).toEqual(floor.stations.flatMap((st) => st.orderIds).sort());
      const binCards = await s.page.$$eval("#bins .order", (nodes) => nodes.map((n) => n.getAttribute("data-order-id") ?? ""));
      expect(binCards.sort()).toEqual(floor.bins.flatMap((bin) => bin.orderIds).sort());
      // No order is invisible: every order the API lists is on the page, at a station or in a bin.
      expect([...new Set([...cards, ...binCards])].sort()).toEqual(all.orders.map((o) => o.id).sort());
      expect(await s.page.locator("#title").innerText()).toBe("Loom Core Factory");
    } finally {
      await s.close();
    }
  });

  it("swaps in a second factory: the floor changes and no name is hard-coded", async () => {
    const s = await session(fixture("factory-b"), "factory-b");
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const ids = await s.page.$$eval("#stations [data-station]", (nodes) => nodes.map((n) => n.getAttribute("data-station")));
      expect(ids).toEqual(["dough", "bake", "tasting"]);
      const text = await s.page.locator("body").innerText();
      expect(text).not.toContain("loom-core");
      expect(text).toContain("Bakery line");
    } finally {
      await s.close();
    }
  });

  it("labels every order value with its source", async () => {
    const s = await session(fixture("loom-core-annotated"), "loom-core");
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const bare = await s.page.$$eval(".order", (nodes) => nodes.filter((n) => n.querySelectorAll(".name .src").length === 0).length);
      expect(bare).toBe(0);
      const sources = await s.page.$$eval(".order .src", (nodes) => nodes.map((n) => n.getAttribute("data-source")));
      expect(new Set(sources)).not.toContain(null);
    } finally {
      await s.close();
    }
  });
});

describe("honesty about values (C3, C5, C7)", () => {
  it("shows unknown as the word unknown, never as zero or a blank", async () => {
    const s = await session(fixture("broken-order"), "broken-demo");
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const cost = (await s.page.locator("#cost-list").innerText());
      expect(cost).toContain("Cost unknown");
      const zeroBars = await s.page.$$eval("progress", (nodes) => nodes.filter((n) => n.getAttribute("data-actual") === "0").length);
      expect(zeroBars).toBe(0);
      await s.page.locator('.order[data-order-id="ord_200001"]').click();
      await until(() => drawerOpen(s.page), "the drawer to open");
      const drawer = await s.page.locator("#drawer-body").innerText();
      expect(drawer).toContain("unknown");
      expect(drawer).toMatch(/Waiting for\s*\n\s*unknown/i);
    } finally {
      await s.close();
    }
  });

  it("keeps replay, sample feed and what-if unavailable with the API's reason", async () => {
    const s = await session(fixture("loom-core-annotated"), "loom-core");
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const api = await json<{ view: { modes: { now: boolean; replay: boolean | string; sample: boolean; whatIf: boolean } } }>(s.base + "/api/v1/floor");
      const modes = await s.page.$$eval("#modes-list li", (nodes) => nodes.map((n) => ({ mode: n.getAttribute("data-mode"), status: n.getAttribute("data-status"), text: n.textContent ?? "" })));
      expect(modes.map((m) => m.mode)).toEqual(["now", "replay", "sample", "whatIf"]);
      expect(modes.find((m) => m.mode === "now")?.status).toBe("available");
      for (const id of ["sample", "whatIf"] as const) {
        expect(api.view.modes[id], id).toBe(false);
        const row = modes.find((m) => m.mode === id);
        expect(row?.status, id).toBe("unavailable");
        expect(row?.text, id).toContain("not available");
      }
      const replay = modes.find((m) => m.mode === "replay");
      if (typeof api.view.modes.replay === "string") expect(replay?.text).toContain(api.view.modes.replay);
    } finally {
      await s.close();
    }
  });

  it("matches every cost bar to the API it came from", async () => {
    const s = await session(fixture("factory-b"), "factory-b");
    try {
      const cost = await json<{ orders: { id: string; cost: { actual: { value: number | null }; ceiling: { value: number | null } } }[] }>(s.base + "/api/v1/cost");
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const bars = await s.page.$$eval("#cost-list [data-cost-order]", (nodes) =>
        nodes.map((n) => {
          const bar = n.querySelector("progress");
          return { id: n.getAttribute("data-cost-order"), actual: bar?.getAttribute("data-actual") ?? null, ceiling: bar?.getAttribute("data-ceiling") ?? null };
        }),
      );
      for (const order of cost.orders) {
        const bar = bars.find((b) => b.id === order.id);
        expect(bar, order.id).toBeTruthy();
        if (order.cost.actual.value === null || order.cost.ceiling.value === null) {
          expect(bar?.actual, order.id).toBeNull();
        } else {
          expect(Number(bar?.actual), order.id).toBe(order.cost.actual.value);
          expect(Number(bar?.ceiling), order.id).toBe(order.cost.ceiling.value);
        }
      }
    } finally {
      await s.close();
    }
  });

  it("flags a work-in-progress breach in text, not by colour alone", async () => {
    const s = await session(fixture("factory-b"), "factory-b");
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      expect(await s.page.locator("#wip").getAttribute("data-breach")).toBe("true");
      expect(await s.page.locator("#wip").innerText()).toContain("over the work-in-progress limit");
      expect(await s.page.locator('[data-station="bake"]').getAttribute("data-over")).toBe("true");
      expect(await s.page.locator('[data-station="bake"]').innerText()).toContain("over limit");
    } finally {
      await s.close();
    }
  });
});

describe("the drawer and the keyboard (C6, C12)", () => {
  it("opens on an order, closes on Escape, and restores focus to the card", async () => {
    const s = await session(fixture("loom-core-annotated"), "loom-core");
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const card = s.page.locator(".order").first();
      const id = await card.getAttribute("data-order-id");
      await card.click();
      await until(() => drawerOpen(s.page), "the drawer to open");
      const body = await s.page.locator("#drawer-body").innerText();
      expect(body).toContain("Acceptance checks");
      expect(body).toContain("Depends on");
      await s.page.keyboard.press("Escape");
      await until(() => drawerClosed(s.page), "Escape to close the drawer");
      const focus = await s.page.evaluate(() => document.activeElement?.getAttribute("data-order-id") ?? null);
      expect(focus).toBe(id);
    } finally {
      await s.close();
    }
  });

  it("reaches a card by Tab and opens it with Enter", async () => {
    const s = await session(fixture("loom-core-annotated"), "loom-core");
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      let reached = false;
      for (let i = 0; i < 60 && !reached; i++) {
        await s.page.keyboard.press("Tab");
        reached = await s.page.evaluate(() => document.activeElement?.classList.contains("order") === true);
      }
      expect(reached, "Tab never reached an order card").toBe(true);
      await s.page.keyboard.press("Enter");
      await until(() => drawerOpen(s.page), "Enter to open the drawer");
    } finally {
      await s.close();
    }
  });

  it("fits a 390 pixel phone with no horizontal scroll", async () => {
    const s = await session(fixture("loom-core-annotated"), "loom-core", 390);
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const fit = await s.page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, wide: window.innerWidth }));
      expect(fit.scroll).toBeLessThanOrEqual(fit.wide);
    } finally {
      await s.close();
    }
  });

  it("passes an automated accessibility check with no serious or critical findings", async () => {
    const s = await session(fixture("loom-core-annotated"), "loom-core");
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      // The entrance animation (ord_000012) starts at opacity 0, which axe reads as low contrast. Check the settled page.
      await s.page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished)));
      const results = await new AxeBuilder({ page: s.page }).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id + ": " + v.help);
      expect(bad).toEqual([]);
    } finally {
      await s.close();
    }
  });
});

describe("it is a page, not a shell (C7, C13, C15)", () => {
  it("serves a policy that forbids inline script and eval", async () => {
    const s = await session(fixture("loom-core-annotated"), "loom-core");
    try {
      const res = await s.page.goto(s.base + "/ui/");
      const csp = res?.headers()["content-security-policy"] ?? "";
      expect(csp).toContain("script-src 'self'");
      expect(csp).not.toContain("unsafe-inline");
      expect(csp).not.toContain("unsafe-eval");
      expect(csp).toContain("default-src 'none'");
      const inline = await s.page.$$eval("script", (nodes) => nodes.filter((n) => !n.getAttribute("src")).length);
      expect(inline).toBe(0);
      const handlers = await s.page.evaluate(() => [...document.querySelectorAll("*")].filter((n) => [...n.attributes].some((a) => a.name.startsWith("on"))).length);
      expect(handlers).toBe(0);
    } finally {
      await s.close();
    }
  });

  it("renders a hostile title as text: nothing runs, nothing is markup", async () => {
    const s = await session(fixture("hostile-text"), "hostile-demo");
    let dialogs = 0;
    s.page.on("dialog", (d) => { dialogs++; void d.dismiss(); });
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      const text = await s.page.locator("body").innerText();
      expect(text).toContain("<script>alert('x')</script>");
      const scripts = await s.page.evaluate(() => [...document.querySelectorAll("script:not([src])")].length);
      expect(scripts).toBe(0);
      const images = await s.page.evaluate(() => document.querySelectorAll("img").length);
      expect(images).toBe(0);
      await s.page.locator('.order[data-order-id="ord_400001"]').click();
      await until(() => drawerOpen(s.page), "the hostile order's drawer to open");
      expect(dialogs).toBe(0);
    } finally {
      await s.close();
    }
  });

  it("sends only GET requests, all to 127.0.0.1", async () => {
    const s = await session(fixture("loom-core-annotated"), "loom-core");
    const seen: { url: string; method: string }[] = [];
    s.page.on("request", (r) => seen.push({ url: r.url(), method: r.method() }));
    try {
      await s.page.goto(s.base + "/ui/");
      await rendered(s.page);
      await s.page.waitForLoadState("networkidle");
      expect(seen.length).toBeGreaterThan(0);
      for (const request of seen) {
        expect(request.method, request.url).toBe("GET");
        expect(request.url.startsWith(s.base + "/")).toBe(true);
      }
    } finally {
      await s.close();
    }
  });
});