// Shared Playwright setup for the motion, parity and screenshot tests (the same pinned-or-cached Chromium as web.e2e.test.ts).
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright";
import { buildServer } from "../src/api/server.js";

export const NOW = new Date("2026-11-28T12:00:00Z");

export function localChromium(): string | undefined {
  if (process.env.PLAYWRIGHT_CHROMIUM && existsSync(process.env.PLAYWRIGHT_CHROMIUM)) return process.env.PLAYWRIGHT_CHROMIUM;
  for (const cache of [join(homedir(), "Library/Caches/ms-playwright"), join(homedir(), ".cache/ms-playwright")]) {
    if (!existsSync(cache)) continue;
    for (const build of readdirSync(cache).filter((n) => n.startsWith("chromium_headless_shell-")).sort().reverse()) {
      for (const plat of ["chrome-headless-shell-mac-arm64", "chrome-headless-shell-mac-x64", "chrome-headless-shell-linux64", "chrome-headless-shell-win64"]) {
        const exe = join(cache, build, plat, plat.includes("win") ? "chrome-headless-shell.exe" : "chrome-headless-shell");
        if (existsSync(exe)) return exe;
      }
    }
  }
  const pinned = chromium.executablePath();
  return existsSync(pinned) ? pinned : undefined;
}

export const launch = (): Promise<Browser> => chromium.launch({ executablePath: localChromium() });

export interface Session {
  page: Page;
  base: string;
  close: () => Promise<void>;
}

export async function session(browser: Browser, root: string, factory: string, ctx: BrowserContextOptions = {}): Promise<Session> {
  const { app } = buildServer({ root, factory, now: () => NOW });
  const base = await app.listen({ host: "127.0.0.1", port: 0 });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...ctx });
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

export const rendered = (page: Page) => page.waitForFunction(() => document.querySelectorAll("#stations .station").length > 0);

export async function until(check: () => Promise<boolean>, what: string, ms = 6000): Promise<void> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("timed out waiting for: " + what);
}

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
