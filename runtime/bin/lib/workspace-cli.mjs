// Thin printers for `loom init` and `loom order ...` (order ord_000006). All logic is in workspace.mjs.
// Exit codes: 0 ok, 1 the work was refused (nothing written), 2 bad usage.
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { AuditLogError } from "./audit-log.mjs";
import { setupProject } from "./git-setup.mjs";
import { createOrder, initWorkspace, listFactories, listOrders, showOrder, WORKSPACE_DIR, WorkspaceError } from "./workspace.mjs";

export class UsageError extends Error {}

function money(n, estimated) {
  return `${n}${estimated ? " (estimate)" : ""}`;
}

function row(r) {
  const spent = r.costUnits === null ? "no cost yet" : money(r.costUnits, r.estimated);
  const ceil = r.ceiling === null ? "unknown ceiling" : String(r.ceiling);
  return `${r.id}  ${r.state.padEnd(13)}  ${spent} / ${ceil}${r.over ? "  OVER CEILING" : ""}${r.fileStatus === "ok" ? "" : `  (order file ${r.fileStatus})`}  ${r.title}`;
}

export function resolveTarget(flags) {
  const root = resolve(flags.root ?? WORKSPACE_DIR);
  let factoryId = flags.factory;
  if (!factoryId) {
    const found = listFactories(root);
    if (found.length === 1) factoryId = found[0];
    else if (found.length === 0) throw new WorkspaceError([`no factory found under ${root}/factories; run loom init first, or pass --root`], "missing");
    else throw new WorkspaceError([`several factories under ${root}/factories (${found.join(", ")}); pass --factory`]);
  }
  return { root, factoryId };
}

export function guard(fn, out, err) {
  try {
    return fn();
  } catch (e) {
    if (e instanceof UsageError) {
      err.write(`loom: ${e.message}\nRun "loom help".\n`);
      return 2;
    }
    if (e instanceof AuditLogError) {
      err.write(`loom: ${e.message}\n`);
      return 1;
    }
    if (!(e instanceof WorkspaceError)) {
      if (e && typeof e.code === "string" && /^E[A-Z0-9]+$/.test(e.code)) {
        err.write(`loom: the file system refused the operation (${e.code}${e.path ? ` at ${e.path}` : ""}): ${e.message.split(", ")[0]}.\nloom: check permissions and free space. Nothing was left half-written by this command unless a message above says so.\n`);
        return 1;
      }
      throw e;
    }
    for (const p of e.problems) err.write(`loom: ${p}\n`);
    if (e.code !== "unknown-order" && e.code !== "missing") err.write("loom: nothing was written.\n");
    return 1;
  }
}

export function initCmd(dir, o, out = process.stdout, err = process.stderr) {
  return guard(() => {
    const params = { ...(o.name === undefined ? {} : { name: o.name }), ...(o.owner === undefined ? {} : { owner: o.owner }), ...(o.testCommand === undefined ? {} : { testCommand: o.testCommand }) };
    const { root, factoryId, files } = initWorkspace({ dir: dir ?? ".", template: o.template, id: o.id, params });
    for (const f of files) out.write(`  wrote ${WORKSPACE_DIR}/factories/${factoryId}/${f}\n`);
    const extra = setupProject({ dir: resolve(dir ?? "."), factoryDir: join(root, "factories", factoryId), noGit: o.git === false });
    for (const f of extra.wrote) out.write(`  wrote ${f}\n`);
    for (const n of extra.notes) out.write(`  note: ${n}\n`);
    // The default gate is `npm test`: say so now if it cannot work here, instead of letting the first run fail on it.
    if (o.testCommand === undefined && !existsSync(join(resolve(dir ?? "."), "package.json"))) out.write(`  note: there is no package.json here, so the default check "npm test" cannot pass yet. Add a package.json with a test script, or set your own check: edit command: in ${WORKSPACE_DIR}/factories/${factoryId}/policy/gates.yaml (or re-init with --test-command "<command>")\n`);
    out.write(`\n${files.length} file(s) written to ${root}.\nNext: loom validate ${root}   then   loom order new --title ... --outcome ... --gate ... --ceiling 5 --price 8\n`);
    return 0;
  }, out, err);
}

export function orderNewCmd(o, out = process.stdout, err = process.stderr) {
  return guard(() => {
    const target = resolveTarget(o);
    const made = createOrder({ ...target, title: o.title, outcome: o.outcome, gates: o.gate, costCeiling: o.ceiling, price: o.price, currency: o.currency, dependsOn: o.dependsOn.length ? o.dependsOn : undefined, catalogItem: o.catalogItem, loop: o.loop, sla: o.sla, warrantyDays: o.warranty, warrantyRemedy: o.remedy, context: o.context.length ? o.context : undefined });
    out.write(`${made.id}\nwrote orders/${made.file} and added ${made.id} to the ledger (state draft). Next: loom validate ${target.root}\n`);
    for (const warning of made.warnings ?? []) out.write(`warning: ${warning}\n`);
    return 0;
  }, out, err);
}

export function orderListCmd(o, out = process.stdout, err = process.stderr) {
  return guard(() => {
    const { orders, warnings } = listOrders(resolveTarget(o));
    if (o.json) out.write(`${JSON.stringify({ orders, warnings }, null, 2)}\n`);
    else {
      if (orders.length) out.write("ORDER       STATE          COST SO FAR / CEILING (units, estimates)  TITLE\n");
      for (const r of orders) out.write(`${row(r)}\n`);
      for (const w of warnings) out.write(`warning: ${w}\n`);
      if (orders.length === 0) out.write("no orders yet. Create one with: loom order new\n");
    }
    return 0;
  }, out, err);
}

export function orderShowCmd(id, o, out = process.stdout, err = process.stderr) {
  return guard(() => {
    const x = showOrder({ ...resolveTarget(o), id });
    if (o.json) {
      out.write(`${JSON.stringify(x, null, 2)}\n`);
      return 0;
    }
    out.write(`${x.id}  ${x.title}\nstate: ${x.state}   file: ${x.file}${x.fileStatus === "ok" ? "" : ` (${x.fileStatus})`}\n`);
    out.write(`outcome: ${x.outcome ?? "unknown (order file not readable)"}\n`);
    out.write(`depends on: ${x.dependsOn.join(", ") || "none"}\n`);
    out.write(`price: ${x.price ? `${x.price.amount}${x.price.currency === "XXX" ? " (no currency set)" : ` ${x.price.currency}`}` : "unknown"}   ceiling: ${x.costCeiling ? `${x.costCeiling.amount}${x.costCeiling.currency === "XXX" ? " units" : ` ${x.costCeiling.currency}`}` : "unknown"}   spent: ${x.costUnits === null ? "not recorded" : money(x.costUnits, x.estimated)}\n`);
    out.write(`bill of context: ${x.billOfContext.map((b) => `${b.pack}@${b.version}`).join(", ") || "none"}\n`);
    out.write("acceptance checks:\n");
    x.acceptanceGates.forEach((g, i) => out.write(`  ${i + 1}. ${g}\n`));
    return 0;
  }, out, err);
}
