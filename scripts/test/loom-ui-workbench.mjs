import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.LOOM_UI_URL ?? "http://127.0.0.1:3000";
const executablePath = process.env.LOOM_UI_CHROMIUM_PATH;
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  ...(process.env.LOOM_UI_CHROMIUM_SINGLE_PROCESS === "1" ? { args: ["--single-process"] } : {}),
});

try {
  // An isolated context ensures no plan, role preference or approval carries over.
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(new URL("/workbench?factory=ready&view=l-req", base).href);
  const role = page.getByRole("combobox", { name: "Role", exact: true });
  const button = name => page.getByRole("button", { name, exact: true });
  const tab = name => page.getByRole("tab", { name: new RegExp(`^${name}(?:\\s+needs attention)?$`, "i") });
  const ask = async prompt => {
    const field = page.getByRole("textbox", { name: "Message Loom" });
    await field.fill(prompt);
    await field.press("Enter");
  };

  await role.selectOption("qa");
  await ask("Create a plan");
  await page.getByRole("alert").filter({ hasText: "Policy: QA engineer may not create a plan" }).waitFor();
  await tab("Plan").click();
  assert.equal(await button("Approve and start agents").count(), 0, "a denied command must not create a plan");

  await role.selectOption("owner");
  await ask("Understand this repository");
  await tab("Map").waitFor();
  await ask("Create a plan");
  await button("Approve and start agents").click();
  const approval = page.getByRole("alertdialog", { name: "Approval required" });
  await approval.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByRole("heading", { name: "Finished, awaiting review" }).waitFor();

  await tab("Code").click();
  const files = page.getByRole("navigation", { name: "Changed files" }).getByRole("button");
  assert.equal(await files.count(), 3);
  for (let i = 0; i < 3; i++) {
    await files.nth(i).click();
    await button("Mark as reviewed").click();
  }
  await ask("Run verification");
  await button("Open delivery package").click();

  const approve = button("Approve outcome");
  // The same ready package stays open throughout the role matrix.
  for (const value of ["owner", "cto", "sa", "dev", "pm", "ea", "qa", "sec", "plat"]) {
    await role.selectOption(value);
    const permitted = ["owner", "cto", "sa", "dev"].includes(value);
    assert.equal(await approve.isEnabled(), permitted, `approve availability for ${value}`);
  }
  await role.selectOption("cto");
  await approve.click();
  await page.getByText(/Approved by CTO \/ Engineering leader\./).waitFor();
  assert.equal(await approve.count(), 0, "an approved package cannot be approved again");
  await page.reload();
  await ask("Open delivery package");
  await page.getByText(/Approved by CTO \/ Engineering leader\./).waitFor();
  console.log("Workbench passed: typed planning denial, nine-role delivery availability, CTO approval, and persisted approver.");
} finally {
  await browser.close();
}
