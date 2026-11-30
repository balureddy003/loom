// `loom state`, `loom run` and `loom harness check`: thin printers over write.mjs, engine/ and harness.mjs. Parsing is done by commander in loom.mjs.
// Exit codes for `loom run`: 0 the run was accepted (gates passed, or critique accepted when the factory has no automated gate),
// 1 it failed (error, never converged, a gate still failing), 3 it stopped by design (needs a human, cost ceiling reached, or the loop ended with nothing having checked the work).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertRunnable, commandExecutor, commandGateRunner, plugins, resumeOrder, runOrder, stubExecutor } from "./engine/index.mjs";
import { assertSandboxSupported, loadSandboxSettings } from "./claude-sandbox.mjs";
import { check, HarnessError, loadHarness, protectedPaths } from "./harness.mjs";
import { parseProtectedPaths } from "./protected-snapshot.mjs";
import { assertReceiptWritable, recordAcceptance, setOrderState } from "./write.mjs";
import { guard, resolveTarget, UsageError } from "./workspace-cli.mjs";
import { showOrder, WorkspaceError } from "./workspace.mjs";

const ADAPTER = resolve(dirname(fileURLToPath(import.meta.url)), "..", "adapters", "claude-code.mjs");

function whoAmI() {
  const g = spawnSync("git", ["config", "user.name"], { encoding: "utf8" });
  return (g.status === 0 && g.stdout.trim()) || process.env.USER || process.env.USERNAME || "unknown";
}

export function stateCmd(id, to, o, out = process.stdout, err = process.stderr) {
  return guard(() => {
    const target = resolveTarget(o);
    const receiptKey = o.receiptKey ?? process.env.LOOM_RECEIPT_KEY ?? null;
    if (to === "accepted") assertReceiptWritable({ ...target, receiptKey }); // accepted is final: refuse now if the receipt could not be written
    const r = setOrderState({ ...target, id, to, via: "cli", override: o.overrideReason ? { reason: o.overrideReason } : undefined });
    out.write(`${r.id}: ${r.from} -> ${r.state}${r.overridden ? " (override recorded)" : ""}\n`);
    for (const w of r.warnings) out.write(`warning: ${w}\n`);
    if (to === "accepted") {
      let receipt;
      try {
        const recorded = recordAcceptance({ ...target, id, by: o.by ?? whoAmI(), receiptKey, model: o.model ?? process.env.LOOM_MODEL ?? null });
        receipt = recorded.receipt;
        for (const w of recorded.warnings) out.write(`warning: ${w}\n`);
        if (recorded.signed) out.write(`signed receipt: ${recorded.receiptFile} (key ${recorded.signedKeyid})\n`);
        else if (recorded.statementFile) out.write(`unsigned statement: ${recorded.statementFile}\n`);
      } catch (e) {
        // The check above makes this rare, but accepted cannot be undone: say plainly what state things are in.
        err.write(`loom: ${id} is now accepted but its receipt could NOT be written (${e.message}). Fix the audit folder and write the receipt by hand; do not rely on this order's audit trail until then.\n`);
        throw e;
      }
      out.write(`receipt: accepted by ${receipt.acceptedBy} (self-declared) at ${receipt.at}, cost ${receipt.costUnits ?? "not recorded"} units${receipt.estimated ? " (estimate)" : ""}; latest run: ${receipt.latestRun ? `${receipt.latestRun.outcome}, file ${receipt.latestRun.file}` : "none on record"}\n`);
    }
    return 0;
  }, out, err);
}

const line = (_n, p) => `${p.action ?? p.tool} ${String(p.target).replace(/\s+/g, " ").slice(0, 100)}${String(p.target).length > 100 ? "..." : ""}  (${p.reason})`;

function describe(f, order, out) {
  const unit = `${f.totalCostUnits} units (ESTIMATE)`;
  const manual = f.manualGates?.length ? ` Not checked by the engine, check by hand: ${f.manualGates.join(", ")}.` : "";
  const failed = [...f.steps].reverse().find((st) => st.gates?.some((g) => g.status === "fail"))?.gates?.filter((g) => g.status === "fail") ?? [];
  const lastCritique = [...f.steps].reverse().find((s) => s.phase === "critique");
  const say = (m) => out.write(`${m}\n`);
  say("");
  if (f.outcome === "gates-passed") say(`OK  ${f.orderId}: gates passed (${f.gates.map((g) => `${g.gate}: ${g.status}`).join(", ")}) after ${f.steps.length} steps, ${unit}. State: in-inspection. A human or the inspector accepts: loom state ${f.orderId} accepted.${manual}`);
  else if (f.outcome === "accepted-unverified") say(`OK? ${f.orderId}: the loop ended, but NOTHING checked the work: no critique ran and no gate passed${f.manualGates?.length ? ` (${f.manualGates.join(", ")} have no command, so they are manual)` : ""}. ${unit}. State: in-inspection. Inspect it yourself before: loom state ${f.orderId} accepted.`);
  else if (f.outcome === "critique-accepted") {
    say(`OK  ${f.orderId}: the agent's critique accepted it after ${f.steps.length} steps, ${unit}. State: in-inspection.`);
    say(`    NO automated gate passed${f.manualGates?.length ? ` (${f.manualGates.join(", ")} have no command, so they are manual)` : ""}; add a command in policy/gates.yaml. These acceptance checks were NOT verified by the engine:`);
    for (const g of order?.acceptanceGates ?? []) say(`      - ${g}`);
  } else if (f.outcome === "max-iterations" || f.outcome === "stopped-iteration-limit") {
    say(`STOP ${f.orderId}: iteration limit reached after ${f.steps?.length ? Math.max(...f.steps.map((s) => s.iteration)) : 1} iterations, ${unit}. State: stopped.`);
    if (f.failedGates?.length) say(`     Still failing: ${f.failedGates.join(", ")}`);
    if (lastCritique) say(`     Last critique: ${lastCritique.summary.slice(0, 300)}`);
    say(`     Review the failures, fix the cause, then: loom state ${f.orderId} ready   and run again.`);
  } else if (f.outcome === "stopped-budget-reservation") {
    const b = f.budget ?? {};
    say(`STOP ${f.orderId}: the next agent call was refused before it ran. Estimate ${b.estimate ?? "?"} units, ceiling ${b.ceiling ?? "?"}, spent ${b.spent ?? "?"}, held ${b.held ?? "?"}, budget left ${b.left ?? "?"}. State: stopped, ${unit} recorded.`);
    say(`     Raise the ceiling or reduce the estimate, then: loom state ${f.orderId} ready   and run again.`);
  } else if (f.outcome === "stopped-no-progress") {
    say(`STOP ${f.orderId}: the same failing assertion appeared twice, so the loop stopped before another agent call. State: stopped, ${unit} recorded.`);
    if (f.failedGates?.length) say(`     Still failing: ${f.failedGates.join(", ")}`);
    say(`     Fix the assertion or the code it checks, then: loom state ${f.orderId} ready   and run again.`);
  } else if (f.outcome === "stopped-wall-clock") {
    say(`STOP ${f.orderId}: the wall-clock limit was reached. State: stopped, ${unit} recorded.`);
    say(`     Re-scope the order or raise budget.maxWallMinutes, then: loom state ${f.orderId} ready   and run again.`);
  } else if (f.outcome === "stopped-resume-unsafe") {
    say(`STOP ${f.orderId}: an earlier agent call has no recorded result, so loom did NOT re-run it. State: stopped, ${unit} recorded.`);
    say(`     Inspect the journal and the workspace. If a retry is safe: loom state ${f.orderId} ready   then run again; do not resume blindly.`);
  } else if (f.outcome.startsWith("stopped-needs-human")) {
    say(`STOP ${f.orderId}: a human has to decide. The agent was blocked on ${f.needsHuman.length} action(s):`);
    for (const p of f.needsHuman) say(`     - ${line(0, p)}`);
    say(`     Do it yourself or change policy/harness.yaml, then: loom state ${f.orderId} ready   and run again. State: stopped, ${unit}.`);
  } else if (f.outcome === "stopped-over-ceiling") say(`STOP ${f.orderId}: cost ceiling reached, ${unit}. State: stopped.${failed.length ? ` The automated check kept failing (${failed.map((g) => g.gate).join(", ")}), which is what used the budget: fix the check first (details below).` : ""} Raise the ceiling or re-scope, then loom state ${f.orderId} ready.`);
  else if (f.outcome === "protected-files-changed") say(`FAIL ${f.orderId}: protected files changed during the run: ${(f.protectedFiles?.changed ?? []).join(", ") || f.error || "unknown"}. ${unit} recorded. State: stopped. A protected file is not something an agent may change; inspect the diff and restore it, then run again.`);
  else if (f.outcome === "phase-failed") say(`FAIL ${f.orderId}: a phase failed (${f.error ?? "no detail"}), ${unit} recorded. State: stopped.`);
  else if (f.outcome.startsWith("stopped-")) say(`STOP ${f.orderId}: ${f.outcome}, ${unit}. State: stopped.`);
  else say(`FAIL ${f.orderId}: ${f.outcome}${f.error ? `: ${f.error}` : ""}, ${unit}. State: stopped.`);
  if (f.blocked?.length) {
    say("     Blocked by the harness (denied, not asked):");
    for (const p of f.blocked.slice(0, 8)) say(`       - ${line(0, p)}`);
  }
  // A failing gate is the most common first-run surprise: show which one and why, and name the usual fix.
  for (const g of failed.slice(0, 3)) {
    say(`     Gate "${g.gate}" failed: ${String(g.evidence).replace(/\s+/g, " ").slice(0, 320)}`);
    if (/missing script|no test specified|ENOENT|not found/i.test(String(g.evidence))) say(`     Hint: the gate's command does not work in this project. Edit its command in .loom/factories/<id>/policy/gates.yaml (for example "pytest -q"), or set it at init with: loom init --test-command "<command>"`);
  }
  say(`     Run record: ${f.recordPath}`);
  if (f.exceptionCard) say(`     Exception card: factories/${f.factoryId}/${f.exceptionCard}`);
}

export async function runCmd(id, o, out = process.stdout, err = process.stderr) {
  return runTask(id, o, out, err, false);
}

/** loom resume <id>: replay the journal and continue an in-progress run. The same executor options are required. */
export async function resumeCmd(id, o, out = process.stdout, err = process.stderr) {
  return runTask(id, o, out, err, true);
}

async function runTask(id, o, out, err, resume) {
  let task, target;
  const code = guard(() => {
    const kind = o.executor ?? "stub";
    if (o.sandbox && kind !== "claude-code") throw new UsageError("--sandbox only works with --executor claude-code");
    target = resolveTarget(o);
    const order = showOrder({ ...target, id });
    if (resume && order.state !== "in-progress") throw new UsageError(`${id} is ${order.state}; only an in-progress order with a journal can resume. Start a fresh run with: loom run ${id}`);
    if (!resume) assertRunnable(order); // fail before the "running" banner, with a state-specific next step
    let executor;
    if (kind === "stub") executor = stubExecutor({ acceptOn: o.acceptOn ? Number(o.acceptOn) : 2 });
    else if (kind === "command") {
      const [file, ...cmdArgs] = (o.agentCmd ?? "").split(/\s+/).filter(Boolean);
      if (!file) throw new UsageError('--executor command needs --agent-cmd "<program> [args]" (JSON in on stdin, JSON out; see docs/engine-foundation.md)');
      executor = commandExecutor({ file, args: cmdArgs });
    } else if (kind !== "claude-code") throw new UsageError(`executor "${kind}" does not exist; use claude-code (real agent), stub or command`);
    let pluginList = plugins.DEFAULT_PLUGINS;
    if (kind === "claude-code") {
      const policy = typeof o.harness === "string" ? o.harness : join(target.root, "factories", target.factoryId, "policy", "harness.yaml");
      if (!existsSync(policy)) throw new UsageError(`claude-code needs a harness policy and found none at ${policy}; the adapter never runs without one`);
      if (o.sandbox) {
        try {
          assertSandboxSupported();
          loadSandboxSettings(policy);
        } catch (e) {
          throw new UsageError(`sandbox profile cannot start: ${e?.message ?? e}`);
        }
      }
      executor = commandExecutor({ file: process.execPath, args: [ADAPTER], env: { LOOM_HARNESS_POLICY: resolve(policy), ...(o.sandbox ? { LOOM_SANDBOX: "1" } : {}) }, timeoutMs: 20 * 60 * 1000 });
      o.harness = o.harness || true;
    }
    if (o.harness) {
      const file = o.harness === true ? join(target.root, "factories", target.factoryId, "policy", "harness.yaml") : o.harness;
      if (!existsSync(file)) throw new UsageError(`no harness policy at ${file}`);
      pluginList = [...pluginList, plugins.harnessPlugin(loadHarness(file), process.cwd(), protectedPaths(file, process.cwd()))];
    }
    const progress = (hooks) => hooks.hook("phase:after", (e) => out.write(`  ${e.phase.name.padEnd(8)} iteration ${e.iteration}: ${e.result.summary.slice(0, 90).replace(/\s+/g, " ")}${e.result.costUnits ? `  [${e.result.costUnits} units]` : ""}${(e.policy ?? []).length ? `  [${e.policy.length} blocked]` : ""}\n`));
    out.write(`${id}: ${resume ? "resuming" : "running"} (${kind}); each phase can take a minute or more\n`);
    const protectedSetting = process.env.LOOM_PROTECTED_PATHS;
    const protectedList = protectedSetting === undefined ? undefined : parseProtectedPaths(protectedSetting);
    const runInput = { ...target, id, executor, plugins: [progress, ...pluginList], gateRunner: commandGateRunner({ ...target, cwd: process.cwd() }), ...(protectedList === undefined ? {} : { protectedPaths: protectedList }) };
    task = resume ? resumeOrder(runInput) : runOrder(runInput);
    return 0;
  }, out, err);
  if (code !== 0 || !task) return code;
  let f;
  try {
    f = await task;
  } catch (e) {
    if (e instanceof WorkspaceError) {
      for (const p of e.problems) err.write(`loom: ${p}\n`);
      return e.code === "stop-the-line" ? 3 : 1; // over its ceiling before the run starts is a stop by design, same as stopping mid-run
    }
    throw e;
  }
  let order = null;
  try { order = showOrder({ ...target, id }); } catch { /* the summary still prints */ }
  describe(f, order, out);
  if (f.outcome === "gates-passed" || f.outcome === "critique-accepted") return 0;
  if (f.outcome === "accepted-unverified") return 3; // the loop ended but nothing checked the work: a human has to look, so it is not a plain success
  return f.outcome.startsWith("stopped") ? 3 : 1;
}

/** loom harness check <action> <target>. Exit 0 allow, 1 deny, 3 ask. Prints one JSON line. For hooks and scripts. */
export function harnessCheckCmd(action, target, o, out = process.stdout, err = process.stderr) {
  try {
    let file = o.policy;
    if (!file) {
      try { const t = resolveTarget(o); file = join(t.root, "factories", t.factoryId, "policy", "harness.yaml"); } catch { file = "factories/loom-core/policy/harness.yaml"; }
    }
    if (!existsSync(file)) { err.write(`loom: no harness policy at ${file} (pass --policy <file>)\n`); return 2; }
    const d = check(loadHarness(file), { action, target, repoRoot: process.cwd(), protect: protectedPaths(file, process.cwd()) });
    out.write(`${JSON.stringify({ action, target, ...d })}\n`);
    return d.decision === "allow" ? 0 : d.decision === "ask" ? 3 : 1;
  } catch (e) {
    if (!(e instanceof HarnessError)) throw e;
    for (const p of e.problems) err.write(`loom: ${p}\n`);
    return 2;
  }
}
