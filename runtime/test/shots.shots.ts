// Screenshot baselines at 1180 and 390 pixels with animations disabled (order ord_000012, gate G5, way 3).
// A baseline is only compared on the platform that recorded it (test/__shots__/<platform>-<arch>/platform.json);
// fonts and browser builds differ between machines, so a cross-platform byte comparison would fail every time.
// UPDATE_SHOTS=1 records or replaces this platform's baseline. The prototype is also captured, for a human to compare
// side by side: the two are different designs, so they are never compared by machine.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { arch, platform } from "node:os";
import { join } from "node:path";
import type { Browser } from "playwright";
import { fixture, repoRoot, runtimeDir } from "./helpers.js";
import { launch, rendered, session } from "./browser.js";

let browser: Browser;
beforeAll(async () => {
  browser = await launch();
});
afterAll(async () => {
  await browser?.close();
});

const dir = join(runtimeDir, "test/__shots__", platform() + "-" + arch());
const out = join(runtimeDir, "test/out");
const update = process.env.UPDATE_SHOTS === "1";
const widths = [1180, 390] as const;

describe("screenshots of the floor, animations disabled, same platform only", () => {
  for (const width of widths) {
    it("matches this platform's baseline at " + width + " pixels", async () => {
      const s = await session(browser, fixture("loom-core-annotated"), "loom-core", { viewport: { width, height: 900 }, deviceScaleFactor: 1 });
      try {
        await s.page.addInitScript(() => localStorage.setItem("loom.motion.v1", "off"));
        await s.page.goto(s.base + "/ui/");
        await rendered(s.page);
        const png = await s.page.screenshot({ fullPage: true, animations: "disabled", caret: "hide" });
        const file = join(dir, "floor-" + width + ".png");
        const sidecar = join(dir, "platform.json");
        const info = { platform: platform(), arch: arch(), browser: browser.version(), width, note: "Compared only where platform, arch and browser version match." };
        if (update) {
          mkdirSync(dir, { recursive: true });
          writeFileSync(file, png);
          writeFileSync(sidecar, JSON.stringify({ ...info, width: undefined }, null, 2) + "\n");
          return;
        }
        expect(existsSync(file), "no baseline for " + platform() + "-" + arch() + ". Run: UPDATE_SHOTS=1 npm run test:shots -w runtime").toBe(true);
        const recorded = JSON.parse(readFileSync(sidecar, "utf8")) as { platform: string; arch: string; browser: string };
        expect({ platform: recorded.platform, arch: recorded.arch, browser: recorded.browser }, "the baseline was recorded on a different browser build; re-record it").toEqual({
          platform: info.platform,
          arch: info.arch,
          browser: info.browser,
        });
        const same = Buffer.compare(png, readFileSync(file)) === 0;
        if (!same) {
          mkdirSync(out, { recursive: true });
          writeFileSync(join(out, "floor-" + width + ".actual.png"), png);
        }
        expect(same, "pixels differ from the baseline; the actual image is in runtime/test/out/").toBe(true);
      } finally {
        await s.close();
      }
    });
  }

  it("captures the prototype at both widths for side-by-side review (not compared)", async () => {
    mkdirSync(out, { recursive: true });
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      await page.route(/^https?:/, (route) => route.abort());
      await page.goto("file://" + join(repoRoot, "docs/prototype/control-tower.html"));
      await page.click("#mo-off");
      await page.screenshot({ path: join(out, "prototype-" + width + ".png"), fullPage: true, animations: "disabled", caret: "hide" });
      await context.close();
    }
    expect(existsSync(join(out, "prototype-1180.png"))).toBe(true);
  });
});
