import { join } from "node:path";
import { exists, readYaml } from "./fs-util.js";
import type { BinDef, Station, ViewDoc, Warning } from "./types.js";
import { isRec, num, str, strList } from "./util.js";
import { validators } from "./validate.js";

/** Built-in defaults used when factories/<id>/views/floor.yaml is absent. */
export function defaultView(): ViewDoc {
  return {
    layout: "line",
    bins: {
      inbox: { label: "Inbox", states: ["draft", "ready"] },
      done: { label: "Done", states: ["accepted"] },
    },
    // Applied only when the named station exists in the factory; otherwise the station stays unknown.
    stateToStation: { "in-progress": "build", "in-inspection": "inspect" },
    costWarnAt: 0.8,
    qualityGate: null,
    modes: { now: true, replay: "auto", sample: false, whatIf: false },
    kpis: ["in-progress", "needs-you", "cost", "accepted"],
  };
}

export function loadView(factoryDir: string, warnings: Warning[]): { view: ViewDoc; source: "file" | "derived"; asOf: string | null } {
  const path = join(factoryDir, "views", "floor.yaml");
  const rel = "views/floor.yaml";
  const base = defaultView();
  if (!exists(path)) return { view: base, source: "derived", asOf: null };
  const r = readYaml(path);
  if (!r.ok || !isRec(r.value)) {
    warnings.push({ file: rel, code: "view-unreadable", message: r.ok ? "not a mapping" : r.message });
    return { view: base, source: "derived", asOf: null };
  }
  const errs = validators().view(r.value);
  if (errs.length) {
    for (const m of errs) warnings.push({ file: rel, code: "view-schema", message: m });
    return { view: base, source: "derived", asOf: null };
  }
  const d = r.value;
  const bins: Record<string, BinDef> = {};
  if (isRec(d.bins)) for (const [id, b] of Object.entries(d.bins)) if (isRec(b)) bins[id] = { label: str(b.label) ?? id, states: strList(b.states) };
  const s2s: Record<string, string> = {};
  if (isRec(d.stateToStation)) for (const [k, v] of Object.entries(d.stateToStation)) if (typeof v === "string") s2s[k] = v;
  const modes = isRec(d.modes) ? d.modes : {};
  const badges = isRec(d.stationBadges) ? d.stationBadges : {};
  return {
    source: "file",
    asOf: r.asOf,
    view: {
      layout: "line",
      bins: isRec(d.bins) ? bins : base.bins,
      stateToStation: isRec(d.stateToStation) ? s2s : base.stateToStation,
      costWarnAt: isRec(d.thresholds) ? (num(d.thresholds.costWarnAt) ?? base.costWarnAt) : base.costWarnAt,
      qualityGate: Array.isArray(badges.qualityGate) ? strList(badges.qualityGate) : null,
      modes: {
        now: typeof modes.now === "boolean" ? modes.now : base.modes.now,
        replay: typeof modes.replay === "boolean" || typeof modes.replay === "string" ? modes.replay : base.modes.replay,
        sample: typeof modes.sample === "boolean" ? modes.sample : base.modes.sample,
        whatIf: typeof modes.whatIf === "boolean" ? modes.whatIf : base.modes.whatIf,
      },
      kpis: Array.isArray(d.kpis) ? strList(d.kpis) : base.kpis,
    },
  };
}

export function isQualityGate(view: ViewDoc, s: Station): boolean {
  return view.qualityGate ? view.qualityGate.includes(s.id) : s.gates.includes("acceptance-test");
}
