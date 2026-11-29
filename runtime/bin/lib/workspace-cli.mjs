// Thin printers for `loom init` and `loom order ...` (order ord_000006). All logic is in workspace.mjs.
// Exit codes: 0 ok, 1 the work was refused (nothing written), 2 bad usage.
import { resolve } from "node:path";
import { createOrder, initWorkspace, listFactories, listOrders, showOrder, WORKSPACE_DIR, WorkspaceError } from "./workspace.mjs";

export class UsageError extends Error {}

/** Tiny flag parser. spec: { name: "value" | "list" | "bool" }. Returns { positional, flags }. */
export function parse(args, spec) {
  const positional = [];
  const flags = Object.create(null);
  for (let i = 0; i < args.length; i++) {
    let a = args[i];
    if (!a.startsWith("--")) {
      positional.push(a);
      continue;
    }
    let inline;
    const eq = a.indexOf("=");
    if (eq > 0) {
      inline = a.slice(eq + 1);
      a = a.slice(0, eq);
    }
    const kind = spec[a.slice(2)];
    if (!kind) throw new UsageError(`unknown option ${a}`);
    const name = a.slice(2);
    if (kind === "bool") {
      flags[name] = true;
      continue;
    }
    const value = inline ?? args[++i];
    if (value === undefined) throw new UsageError(`${a} needs a value`);
    if (kind === "list") (flags[name] ??= []).push(value);
    else if (name in flags) throw new UsageError(`${a} given twice`);
    else flags[name] = value;
  }
  return { positional, flags };
}

function money(n, estimated) {
  return `${n}${estimated ? " (estimate)" : ""}`;
}

function row(r) {
  const spent = r.costUnits === null ? "not recorded" : money(r.costUnits, r.estimated);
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

export function runInit(args, out = process.stdout, err = process.stderr) {
  return guard(() => {
    const { positional, flags } = parse(args, { id: "value", name: "value", template: "value" });
    if (positional.length > 1) throw new UsageError("init takes at most one folder");
    const dir = positional[0] ?? ".";
    const params = flags.name === undefined ? {} : { name: flags.name };
    const { root, factoryId, files } = initWorkspace({ dir, template: flags.template, id: flags.id, params });
    for (const f of files) out.write(`  wrote ${WORKSPACE_DIR}/factories/${factoryId}/${f}\n`);
    out.write(`\n${files.length} file(s) written to ${root}.\nNext: loom validate ${root}   then   loom order new --title ... --outcome ... --gate ... --ceiling 5 --price 8\n`);
    return 0;
  }, out, err);
}

export function runOrder(args, out = process.stdout, err = process.stderr) {
  return guard(() => {
    const sub = args[0];
    const common = { root: "value", factory: "value" };
    if (sub === "new") {
      const { positional, flags } = parse(args.slice(1), { ...common, title: "value", outcome: "value", gate: "list", ceiling: "value", price: "value", currency: "value", "depends-on": "list", "catalog-item": "value", loop: "value" });
      if (positional.length) throw new UsageError(`order new takes options only, not "${positional[0]}"`);
      const target = resolveTarget(flags);
      const made = createOrder({ ...target, title: flags.title, outcome: flags.outcome, gates: flags.gate ?? [], costCeiling: flags.ceiling, price: flags.price, currency: flags.currency, dependsOn: flags["depends-on"], catalogItem: flags["catalog-item"], loop: flags.loop });
      out.write(`${made.id}\nwrote orders/${made.file} and added ${made.id} to the ledger (state draft). Next: loom validate ${target.root}\n`);
      return 0;
    }
    if (sub === "list") {
      const { positional, flags } = parse(args.slice(1), { ...common, json: "bool" });
      if (positional.length) throw new UsageError("order list takes no argument");
      const { orders, warnings } = listOrders(resolveTarget(flags));
      if (flags.json) out.write(`${JSON.stringify({ orders, warnings }, null, 2)}\n`);
      else {
        for (const r of orders) out.write(`${row(r)}\n`);
        for (const w of warnings) out.write(`warning: ${w}\n`);
        if (orders.length === 0) out.write("no orders yet. Create one with: loom order new\n");
      }
      return 0;
    }
    if (sub === "show") {
      const { positional, flags } = parse(args.slice(1), { ...common, json: "bool" });
      if (positional.length !== 1) throw new UsageError("order show needs one order id, for example: loom order show ord_000001");
      const o = showOrder({ ...resolveTarget(flags), id: positional[0] });
      if (flags.json) {
        out.write(`${JSON.stringify(o, null, 2)}\n`);
        return 0;
      }
      out.write(`${o.id}  ${o.title}\nstate: ${o.state}   file: ${o.file}${o.fileStatus === "ok" ? "" : ` (${o.fileStatus})`}\n`);
      out.write(`outcome: ${o.outcome ?? "unknown (order file not readable)"}\n`);
      out.write(`depends on: ${o.dependsOn.join(", ") || "none"}\n`);
      out.write(`price: ${o.price ? `${o.price.amount} ${o.price.currency}` : "unknown"}   ceiling: ${o.costCeiling ? `${o.costCeiling.amount} ${o.costCeiling.currency}` : "unknown"}   spent: ${o.costUnits === null ? "not recorded" : money(o.costUnits, o.estimated)}\n`);
      out.write(`bill of context: ${o.billOfContext.map((b) => `${b.pack}@${b.version}`).join(", ") || "none"}\n`);
      out.write("acceptance checks:\n");
      o.acceptanceGates.forEach((g, i) => out.write(`  ${i + 1}. ${g}\n`));
      return 0;
    }
    throw new UsageError(`order needs a subcommand: new, list or show. Got ${sub === undefined ? "none" : `"${sub}"`}.`);
  }, out, err);
}
