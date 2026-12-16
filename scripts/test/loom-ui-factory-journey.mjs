import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

// Capture the scripted prototype journey in a fresh browser context.
// The clicks exercise demo controls and do not constitute buyer approval.
const base = process.env.LOOM_UI_URL ?? "http://127.0.0.1:3000";
const output = resolve(process.env.LOOM_UI_EVIDENCE_DIR ?? "factories/loom-core/orders/evidence/034");
const executablePath = process.env.LOOM_UI_CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.setDefaultTimeout(25000);
const errors = [];
const captures = [];
page.on("pageerror", error => errors.push(error.message));
page.on("response", response => {
  if (response.status() >= 400 && new URL(response.url()).origin === new URL(base).origin) {
    errors.push(response.status() + " " + new URL(response.url()).pathname);
  }
});
const button = name => page.getByRole("button", { name, exact: true });
const tab = name => page.getByRole("tab", { name, exact: true });
const link = name => page.getByRole("link", { name, exact: true });
const mobile = () => page.setViewportSize({ width: 390, height: 844 });
const desktop = () => page.setViewportSize({ width: 1280, height: 800 });

async function capture(name, target) {
  if (target) {
    await target.waitFor();
    await target.evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
  }
  const size = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    focus: document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent?.trim().slice(0, 80) || null,
  }));
  if (size.document > size.viewport || size.body > size.viewport) {
    const overflow = await page.evaluate(() => [...document.querySelectorAll("main *")].map(el => ({
      tag: el.tagName, text: el.textContent?.trim().slice(0, 70), right: Math.round(el.getBoundingClientRect().right),
    })).filter(el => el.right > window.innerWidth + 1).slice(0, 12));
    throw new Error("Horizontal overflow at " + name + " " + JSON.stringify({ size, overflow }));
  }
  const file = "journey-" + name + ".png";
  await page.screenshot({ path: resolve(output, file), animations: "disabled" });
  captures.push({ file, route: new URL(page.url()).pathname + new URL(page.url()).search, ...size, errors: [...errors] });
}

try {
  await mkdir(output, { recursive: true });
  await page.goto(new URL("/", base).href);
  await capture("01-home-mobile", link("Walk through a sample change"));
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    if (await link("Walk through a sample change").evaluate(el => el === document.activeElement)) break;
  }
  assert.ok(await link("Walk through a sample change").evaluate(el => el === document.activeElement));
  await capture("02-keyboard-focus");
  await desktop();
  await capture("03-home-desktop", link("Walk through a sample change"));
  await mobile();
  await page.goto(new URL("/workbench?wbView=conversation", base).href);
  const emptyConversation = page.getByRole("log", { name: "Conversation" });
  await emptyConversation.getByText(/I am Loom\. Tell me what you want to achieve/).waitFor();
  assert.equal(await emptyConversation.getByRole("button", { name: "Understand this repository" }).count(), 1);
  await capture("03b-empty-conversation-mobile", emptyConversation);
  await page.goto(new URL("/sign-up", base).href);
  await capture("04-signup-mobile", page.getByLabel("Workspace name"));
  await page.getByLabel("Workspace name").fill("Acme Engineering");
  await button("Create demo workspace").click();
  await page.waitForURL("**/onboarding");
  await capture("05-workspace-mobile", button("Draft a change"));
  await button("Sign out").click();
  await page.waitForURL("**/sign-in");
  await capture("06-signin-mobile", button("Continue to workspace"));
  await button("Continue to workspace").click();
  await page.waitForURL("**/onboarding");
  await button("Draft a change").click();
  await page.waitForURL("**/work/new");
  await page.getByLabel("Short name for this change").fill("Limit customer result pages");
  await page.getByLabel("Describe what should change").fill("Limit customer result pages while keeping existing consumers working.");
  await page.getByLabel("Check 1").fill("A request above the limit returns a clear error.");
  await capture("07-draft-mobile", button("Save this draft"));
  await button("Save this draft").click();
  await page.waitForURL("**/work/0*");
  await link("Continue factory setup and return here").click();
  await page.waitForURL("**/factory/setup?*");
  await button("Run discovery").click();
  await capture("08-discovery-loading-mobile", page.getByText("Reading 3 repositories. No files are changed."));
  await button("Declare an answer").first().waitFor();
  for (const field of await page.getByPlaceholder("Name or team").all()) await field.fill("Acme team");
  while (await page.getByRole("button", { name: /^Confirm (brownfield|heritage|greenfield)$/ }).count()) {
    await page.getByRole("button", { name: /^Confirm (brownfield|heritage|greenfield)$/ }).first().click();
  }
  while (await button("Declare an answer").count()) await button("Declare an answer").first().click();
  await capture("09-architecture-mobile", button("Choose Local-first runners"));
  await button("Choose Local-first runners").click();
  await capture("10-knowledge-mobile", page.getByText(/Discovery sources \(/));
  assert.equal(await button("Provision configuration").count(), 0, "Provisioning must wait for knowledge review");
  await button("Acknowledge sources and unknowns").click();
  while (await button("Establish").count()) await button("Establish").first().click();
  await button("Provision configuration").click();
  await button("Run commissioning").waitFor();
  await button("Run commissioning").click();
  await button("Approve allowlist change (policy v2)").waitFor();
  await capture("11-commission-blocked-mobile", button("Approve allowlist change (policy v2)"));
  await desktop();
  await capture("12-commission-blocked-desktop", button("Approve allowlist change (policy v2)"));
  await mobile();
  await page.reload();
  await button("Approve allowlist change (policy v2)").waitFor();
  await button("Approve allowlist change (policy v2)").click();
  await button("Re-run failed scenario").click();
  await button("Accept operating boundaries as accountable owner").waitFor();
  await button("Accept operating boundaries as accountable owner").click();
  await capture("13-commissioned-mobile", link("Return to your saved draft"));
  await link("Return to your saved draft").click();
  await page.waitForURL("**/work/0*");
  await tab("Plan").click();
  await button("Generate plan").click();
  const approvePlan = page.getByRole("button", { name: /Approve plan and/ });
  await approvePlan.waitFor();
  await capture("14-plan-approval-mobile", approvePlan);
  for (let i = 0; i < 60; i++) {
    if (await approvePlan.evaluate(el => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  assert.ok(await approvePlan.evaluate(el => el === document.activeElement), "Plan approval must be reachable by keyboard");
  await capture("14b-plan-keyboard-mobile");
  await page.keyboard.press("Enter");
  await tab("Execution").click();
  await button("Start execution").click();
  await capture("15-execution-running-mobile", page.getByRole("tabpanel", { name: "Execution" }).getByText("Running", { exact: true }));
  await button("Run repair loop").waitFor();
  await tab("Evidence").click();
  await capture("16-verification-failed-mobile", page.getByText("Contract tests for customer-events").first());
  await tab("Execution").click();
  await button("Run repair loop").click();
  await tab("Evidence").click();
  await button("Accept pull request").waitFor();
  await capture("17-independent-review-mobile", button("Accept pull request"));
  await button("Accept pull request").click();
  await page.getByText("Accepted. Actuals recorded.").waitFor();
  await capture("18-receipt-mobile", page.getByText("Acceptance receipt", { exact: true }));
  await page.reload();
  await tab("Evidence").click();
  await page.getByText("Accepted. Actuals recorded.").waitFor();
  await link(/Continue this change into operations/).click();
  await page.waitForURL("**/workbench?*");
  await capture("19-operations-mobile", page.getByRole("heading", { name: "Health, incidents and what to do about them" }));
  await button("Review evolution findings").click();
  await page.waitForURL(/wbView=l-evolve/);
  await button("Promote to requirement").first().click();
  await button("Review promoted requirement").waitFor();
  await capture("20-promoted-mobile", button("Review promoted requirement"));
  await button("Review promoted requirement").first().click();
  await page.waitForURL(/wbView=l-req/);
  await capture("21-requirement-mobile", page.getByText(/Linked to accepted change #0046/).first());
  await page.goBack();
  await page.waitForURL(/wbView=l-evolve/);
  await button("Review promoted requirement").waitFor();
  await page.goForward();
  await page.waitForURL(/wbView=l-req/);
  await page.reload();
  await page.getByText(/Linked to accepted change #0046/).first().waitFor();
  await desktop();
  await capture("22-requirement-desktop", page.getByText(/Linked to accepted change #0046/).first());
  assert.deepEqual(errors, [], "Browser errors must be resolved before recording evidence");
  await writeFile(resolve(output, "journey-metadata.json"), JSON.stringify({
    base, capturedAt: new Date().toISOString(), mode: "local scripted prototype",
    note: "Automated demo clicks do not constitute human approval or buyer signoff.",
    captures, errors,
  }, null, 2) + "\n");
  console.log("Captured " + captures.length + " states. Back, Forward and reload preserved the linked journey.");
} finally {
  await browser.close();
}
