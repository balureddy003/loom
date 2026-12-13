import { ctReduce } from "./contracts";
import { attReduce } from "./docs-extra";
import { adoptionCheck, route as routePicks, type Mode } from "./frontier";
// Reducer for the lifecycle slice. Pure: (state, op, payload, ctx) -> new state plus a notice.
// Every refusal here is a rule, not a stub. The store calls the policy check before this runs.
import {
  ADR_OPTS, BASELINES, buildDeliveryPlan, canaryMetrics, CANARY, DIAGNOSIS, EFFORT_DAYS, EXTRACTED, HERITAGE_COMPARE, HERITAGE_SCENARIOS, lrank, maxFor, fromApproved, NEW_INCIDENT, PRESERVE_THRESHOLD, gateBlock, haltIncident, relChecks, verdict, VTYPES,
  type Ctx, type Env, type Lc, type Out, type Profile, type Req,
} from "./lifecycle-data";

const log = (s: Lc, c: Ctx, text: string): Lc => ({ ...s, log: [{ at: c.at, by: c.by, text }, ...s.log].slice(0, 80) });
const no = (s: Lc, text: string): Out => ({ s, notice: { text, tone: "blocked" } });
const ok = (s: Lc, c: Ctx, text: string, extra?: Partial<Out>): Out => ({ s: log(s, c, text), notice: { text, tone: "ok" }, ...extra });
const preservedShare = (s: Lc) => s.estate.preserved / HERITAGE_SCENARIOS;

export function reduce(s: Lc, op: string, p: Record<string, unknown>, c: Ctx): Out {
  if (op.startsWith("att.")) return attReduce(s, op, p, c);
  if (op.startsWith("ct.") || op.startsWith("tpl.")) return ctReduce(s, op, p, c);
  const id = String(p.id ?? "");
  switch (op) {
    /* ---- estate ---- */
    case "estate.grant": return ok({ ...s, grant: true }, c, "A read grant for billing-batch was recorded (simulated: the repository owner granted access).");
    case "estate.discover": {
      if (id === "billing-batch" && !c.repoGranted && !s.grant) return no(s, "billing-batch cannot be read: there is no read grant. It is recorded as inaccessible, not as empty. Nothing about it is known.");
      if (s.estate.discovered.includes(id)) return no(s, `${id} was already discovered.`);
      return ok({ ...s, estate: { ...s.estate, discovered: [...s.estate.discovered, id] } }, c, `Discovered ${id}. Baseline recorded: ${BASELINES[id]?.build ?? "n/a"}.`);
    }
    case "estate.capture": {
      if (!s.estate.discovered.includes("billing-batch")) return no(s, "Discover billing-batch first. Behaviour cannot be captured from a system Loom cannot read.");
      if (s.estate.preserved >= HERITAGE_SCENARIOS) return no(s, "All scenarios are already captured.");
      const n = Math.min(HERITAGE_SCENARIOS, s.estate.preserved + 6);
      return ok({ ...s, estate: { ...s.estate, preserved: n } }, c, `Captured behaviour: ${n} of ${HERITAGE_SCENARIOS} golden scenarios recorded from the current system.`);
    }
    case "estate.green": {
      const done = s.estate.greenDone.includes(id);
      return ok({ ...s, estate: { ...s.estate, greenDone: done ? s.estate.greenDone.filter((x) => x !== id) : [...s.estate.greenDone, id] } }, c, `${id}: ${done ? "reopened" : "decided"} for the Greenfield foundation.`);
    }
    /* ---- requirements ---- */
    case "req.extract": {
      if (s.extracted) return no(s, "Requirements were already extracted from this conversation.");
      return ok({ ...s, reqs: [...EXTRACTED, ...s.reqs], extracted: true }, c, `Extracted ${EXTRACTED.length} draft requirements from the conversation. Each keeps its source. None is approved yet.`);
    }
    case "req.status": return ok({ ...s, reqs: s.reqs.map((r) => (r.id === id ? { ...r, status: p.status as Req["status"] } : r)) }, c, `${id} set to ${String(p.status)}.`);
    case "req.approve": {
      const r = s.reqs.find((x) => x.id === id); if (!r) return no(s, "No such requirement.");
      if (!r.accept.length) return no(s, `${id} has no acceptance criteria. A requirement cannot be approved without a way to tell it is met.`);
      return ok({ ...s, reqs: s.reqs.map((x) => (x.id === id ? { ...x, status: "approved" } : x)), plan: null }, c, `${id} approved. Any delivery plan built before this is out of date.`);
    }
    /* ---- estimation ---- */
    case "est.set": return { s: { ...s, est: { ...s.est, ...(p.patch as object) } } };
    case "est.plan": {
      const plan = buildDeliveryPlan(s.reqs);
      if (!plan.length) return no(s, "There are no approved requirements that carry work. Approve some first.");
      return ok({ ...s, plan }, c, `Built an executable delivery plan with ${plan.length} tasks from ${s.reqs.filter((r) => r.status === "approved").length} approved requirements.`);
    }
    /* ---- architecture ---- */
    case "adr.propose": {
      const a = s.adrs.find((x) => x.id === id)!; const r = s.reqs.find((x) => x.id === a.req);
      if (a.area !== "ux" && (!r || r.status !== "approved")) return no(s, `Approve ${a.req} first. A design decision answers an approved requirement.`);
      return ok({ ...s, adrs: s.adrs.map((x) => (x.id === id ? { ...x, state: "proposed", opts: ADR_OPTS[id] } : x)) }, c, `The architecture agent proposed ${ADR_OPTS[id].length} alternatives for ${id}, with trade-offs.`);
    }
    case "adr.choose": {
      const a = s.adrs.find((x) => x.id === id)!; if (a.state === "approved") return no(s, "This decision is approved. Supersede it with a new decision instead of editing it.");
      return ok({ ...s, adrs: s.adrs.map((x) => (x.id === id ? { ...x, state: "chosen", chosen: String(p.opt), chosenBy: c.role, why: String(p.why ?? "") } : x)) }, c, `${c.role} chose option ${String(p.opt)} for ${id}.`);
    }
    case "adr.submit": {
      const a = s.adrs.find((x) => x.id === id)!; if (a.state !== "chosen") return no(s, "Choose an option before submitting for review.");
      return ok({ ...s, adrs: s.adrs.map((x) => (x.id === id ? { ...x, state: "in-review" } : x)) }, c, `${id} submitted for architecture review.`);
    }
    case "adr.decide": {
      const a = s.adrs.find((x) => x.id === id)!; if (a.state !== "in-review") return no(s, "This decision is not in review.");
      if (a.chosenBy === c.role) return no(s, `Segregation of duty: the ${c.role} who chose this option cannot also approve it. Another reviewer must.`);
      const yes = p.ok === true;
      return ok({ ...s, adrs: s.adrs.map((x) => (x.id === id ? { ...x, state: yes ? "approved" : "rejected", decidedBy: c.role } : x)) }, c, `${id} ${yes ? "approved" : "rejected"} by ${c.role}.`, yes ? { kev: `ADR ${id} approved: it is now a published decision with its rationale and alternatives.` } : undefined);
    }
    /* ---- verification ---- */
    case "ver.run": {
      const t = VTYPES.find((x) => x.id === id)!; if (t.mirror) return no(s, `${t.label} is produced by the work item's verification. Run it there.`);
      return ok({ ...s, ver: { ...s.ver, [id]: t.scripted.state } }, c, `${t.label}: ${t.scripted.state}. Run by the Verifier, a different agent from the Builder.`);
    }
    case "ver.compare": {
      if (!s.estate.discovered.includes("billing-batch")) return no(s, "There is no captured baseline for billing-batch, so there is nothing to compare against.");
      if (preservedShare(s) < PRESERVE_THRESHOLD) return no(s, `Only ${s.estate.preserved} of ${HERITAGE_SCENARIOS} behaviours are captured. Capture at least ${Math.ceil(PRESERVE_THRESHOLD * HERITAGE_SCENARIOS)} before comparing, or the comparison proves little.`);
      return ok({ ...s, herit: Object.fromEntries(HERITAGE_COMPARE.map((h) => [h.id, h.old === h.next ? "intended" : "pending"])) as Lc["herit"] }, c, "Compared current and proposed behaviour. Differences need a human decision.");
    }
    case "ver.decide": return ok({ ...s, herit: { ...(s.herit ?? {}), [id]: p.decision } as Lc["herit"] }, c, `Difference ${id} marked ${String(p.decision)}.`);
    /* ---- release ---- */
    case "rel.prepare": {
      const step = String(p.step);
      if (step === "impact") return ok({ ...s, rel: { ...s.rel, impact: true } }, c, "Change impact assessed from the software map: customer-web (verified consumer), billing-batch (inferred consumer, may send limit above 100).");
      if (step === "notes") return ok({ ...s, rel: { ...s.rel, notes: "draft" } }, c, "Release notes drafted from the change and the delivered requirements. They are a draft until a person approves.");
      if (step === "build") { if (!c.delivered) return no(s, "Approve delivery of the change first. There is nothing approved to build."); return ok({ ...s, rel: { ...s.rel, build: "customer-api-1.8.0.tgz sha256:9f3a1c…e2" } }, c, "Build artefact produced and fingerprinted."); }
      if (step === "rollback") return ok({ ...s, rel: { ...s.rel, rollback: true } }, c, "Rollback plan recorded: redeploy 1.7.0; no schema change to reverse; verify with the smoke suite.");
      return no(s, "Unknown step.");
    }
    case "rel.notes": { if (s.rel.notes !== "draft") return no(s, "There are no drafted release notes to approve."); return ok({ ...s, rel: { ...s.rel, notes: "approved" } }, c, "Release notes approved."); }
    case "rel.gatesim": return ok({ ...s, rel: { ...s.rel, gateSim: !s.rel.gateSim } }, c, `Simulation control: production gate override ${s.rel.gateSim ? "removed" : "turned on. The factory is still not commissioned for production"}.`);
    case "rel.approve": {
      const shut = gateBlock(s.rel, c, p.env as Env); if (shut) return no(s, `Cannot approve ${String(p.env)}: the factory gate is closed (${shut}).`);
      const env = p.env as Env; const miss = relChecks(s.rel, c).filter((k) => !k.ok);
      if (miss.length) return no(s, `Cannot approve ${env}: ${miss[0].label} is not met (${miss[0].why}).`);
      if (env === "staging" && !s.rel.deployed.includes("development")) return no(s, "Promote through development first. Environments are promoted in order.");
      if (env === "production" && !s.rel.deployed.includes("staging")) return no(s, "Production needs a successful staging deployment first.");
      return ok({ ...s, rel: { ...s.rel, approved: [...s.rel.approved, env] } }, c, `${c.role} approved deployment to ${env}.`);
    }
    case "rel.deploy": {
      const env = p.env as Env;
      const shut = gateBlock(s.rel, c, env); if (shut) return no(s, `Cannot deploy to ${env}: the factory gate is closed (${shut}).`);
      if (!s.rel.build) return no(s, "There is no build artefact to deploy.");
      if (s.rel.deployed.includes(env)) return no(s, `${env} already runs this release.`);
      if (env !== "development" && !s.rel.approved.includes(env)) return no(s, `${env} needs an explicit approval by an authorised person before deployment. Agents do not deploy here.`);
      if (env === "production") { if (s.rel.halted) return no(s, "The previous canary halted. Resolve the cause and reset before trying again."); return ok({ ...s, rel: { ...s.rel, canary: 0, started: true } }, c, "Production deployment started as a canary. Advance it step by step; it halts if the error rate passes its threshold.", {}); }
      return ok({ ...s, rel: { ...s.rel, deployed: [...s.rel.deployed, env] } }, c, `Deployed to ${env} by the pipeline. Post-deployment validation is next.`);
    }
    case "rel.fault": return ok({ ...s, rel: { ...s.rel, fault: !s.rel.fault } }, c, `Simulation control: canary fault ${s.rel.fault ? "removed" : "injected"}. This only changes the scripted metrics.`);
    case "rel.canary": {
      const shut = gateBlock(s.rel, c, "production"); if (shut) return no(s, `Cannot advance the canary: the factory gate is closed (${shut}).`);
      if (!s.rel.approved.includes("production")) return no(s, "Production is not approved.");
      if (s.rel.deployed.includes("production")) return no(s, "Production already runs this release.");
      if (!s.rel.started) return no(s, "Start the canary first.");
      if (s.rel.halted) return no(s, "The canary is halted.");
      const next = CANARY.find((x) => x > s.rel.canary)!; const m = canaryMetrics(next, s.rel.fault);
      if (m.errorRate > m.threshold) return ok({ ...s, incidents: [haltIncident(s.incidents.filter((i) => i.halt).length, next, m.errorRate, m.threshold), ...s.incidents], rel: { ...s.rel, canary: next, halted: `Halted at ${next}%: error rate ${m.errorRate.toFixed(1)}% is above ${m.threshold.toFixed(1)}%. Traffic returned to 1.7.0.` } }, c, `Canary halted at ${next}%: error rate ${m.errorRate.toFixed(1)}% above the ${m.threshold.toFixed(1)}% threshold. Traffic was returned to 1.7.0 automatically.`);
      if (next === 100) return ok({ ...s, rel: { ...s.rel, canary: 100, deployed: [...s.rel.deployed, "production"] }, incidents: s.incidents.some((i) => i.id === NEW_INCIDENT.id) ? s.incidents : [NEW_INCIDENT, ...s.incidents] }, c, "Canary reached 100% within thresholds. Production runs 1.8.0.", { kev: "Release 1.8.0 reached production." });
      return ok({ ...s, rel: { ...s.rel, canary: next } }, c, `Canary at ${next}%: error rate ${m.errorRate.toFixed(1)}%, p95 ${m.p95} ms. Within thresholds.`);
    }
    case "rel.post": { const env = p.env as Env; if (!s.rel.deployed.includes(env)) return no(s, `${env} has not been deployed.`); return ok({ ...s, rel: { ...s.rel, post: [...s.rel.post, env] } }, c, `Post-deployment validation passed in ${env} (smoke suite, 4 of 4).`); }
    case "rel.reset": return ok({ ...s, incidents: s.incidents.map((i) => (i.halt && i.state !== "resolved" ? { ...i, state: "resolved" as const, rca: "Not established. Closed when the canary was reset." } : i)), rel: { ...s.rel, halted: null, canary: 0, started: false, fault: false, approved: s.rel.approved.filter((e) => e !== "production") } }, c, "Canary reset. Production approval was withdrawn and must be given again.");
    case "rel.rollback": {
      if (!s.rel.deployed.includes("production")) return no(s, "Production does not run this release.");
      return ok({ ...s, rel: { ...s.rel, deployed: s.rel.deployed.filter((e) => e !== "production"), post: s.rel.post.filter((e) => e !== "production"), rolledBack: true, canary: 0, started: false, approved: s.rel.approved.filter((e) => e !== "production") } }, c, "Production rolled back to 1.7.0 using the recorded plan.");
    }
    /* ---- operations ---- */
    case "ops.investigate": {
      const i = s.incidents.find((x) => x.id === id); if (!i || i.state === "resolved") return no(s, "That incident is not open.");
      return ok({ ...s, incidents: s.incidents.map((x) => (x.id === id ? { ...x, state: "diagnosed", hyps: DIAGNOSIS.hyps, actions: DIAGNOSIS.actions } : x)) }, c, "The operations agent investigated: 1 inferred cause, 2 ruled out. It recommends actions but cannot run the medium or high-impact ones.");
    }
    case "ops.act": {
      const i = s.incidents.find((x) => x.id === id)!; const a = i.actions.find((x) => x.id === p.act); if (!a) return no(s, "No such action.");
      if (a.state !== "proposed") return no(s, "That action was already handled.");
      const next = a.impact === "low" ? "done" : "pending-approval";
      let t: Lc = { ...s, incidents: s.incidents.map((x) => (x.id === id ? { ...x, actions: x.actions.map((y) => (y.id === a.id ? { ...y, state: next as typeof a.state } : y)), state: next === "done" ? ("resolved" as const) : x.state } : x)) };
      if (next === "done") t = { ...t, incidents: t.incidents.map((x) => (x.id === id ? { ...x, rca: "Caused by billing-batch sending limit=500 after the range rule. Contained by a request to cap the caller." } : x)) };
      return ok(t, c, next === "done" ? `Low-impact action done: ${a.text}.` : `${a.impact}-impact action needs approval: ${a.text}.`);
    }
    case "ops.approve": {
      const i = s.incidents.find((x) => x.id === id)!; const a = i.actions.find((x) => x.id === p.act); if (!a || a.state !== "pending-approval") return no(s, "Nothing is waiting for approval there.");
      const yes = p.ok === true; let t: Lc = { ...s, incidents: s.incidents.map((x) => (x.id === id ? { ...x, actions: x.actions.map((y) => (y.id === a.id ? { ...y, state: yes ? ("done" as const) : ("declined" as const) } : y)), state: yes ? ("resolved" as const) : x.state, rca: yes ? "Caused by billing-batch sending limit=500 after the range rule. Contained by the approved action." : x.rca } : x)) };
      if (yes && a.id === "a3") t = { ...t, rel: { ...t.rel, deployed: t.rel.deployed.filter((e) => e !== "production"), rolledBack: true } };
      return ok(t, c, `${a.text}: ${yes ? "approved and executed" : "declined"}.`);
    }
    case "ops.req": {
      const i = s.incidents.find((x) => x.id === id)!; if (s.reqs.some((r) => r.origin === "incident" && r.source.includes(id))) return no(s, "A requirement already came from this incident.");
      const failover = id === "INC-2037";
      const r: Req = {
        id: `R${s.reqs.length + 1}`, type: "functional",
        text: failover ? "The customer connection pool recovers after a database failover without sustained elevated latency." : "Tell known consumers before a breaking validation rule ships, and support a transition period.",
        source: `Incident ${id}: ${i.title}${p.changeRef ? ` · follows ${String(p.changeRef)}` : ""}`,
        accept: failover ? ["A failover recovery test restores healthy connections within 30 seconds", "p95 latency returns below the 300 ms objective after recovery"] : ["Known consumers notified before release", "A documented transition path exists"],
        status: "draft", origin: "incident", size: 2, tests: []
      };
      return ok({ ...s, reqs: [...s.reqs, r] }, c, `Created ${r.id} from ${i.id}. The lesson now feeds planning.`);
    }
    /* ---- evolution ---- */
    case "evo.promote": {
      const f = s.findings.find((x) => x.id === id)!;
      if (f.needsPreserve && preservedShare(s) < PRESERVE_THRESHOLD) return no(s, `Modernising ${f.kind.toLowerCase()} touches a Heritage system. Behavioural evidence is ${s.estate.preserved} of ${HERITAGE_SCENARIOS}; ${Math.ceil(PRESERVE_THRESHOLD * HERITAGE_SCENARIOS)} are needed first.`);
      const r: Req = { id: `R${s.reqs.length + 1}`, type: "functional", text: f.text.replace(/\.$/, ""), source: `Evolution finding ${f.id}`, accept: ["Finding no longer reproduces", "No regression in existing tests"], status: "draft", origin: "evolution", size: EFFORT_DAYS[f.effort], tests: [] };
      return ok({ ...s, reqs: [...s.reqs, r], findings: s.findings.map((x) => (x.id === id ? { ...x, state: "promoted", req: r.id } : x)) }, c, `Promoted ${f.id} to requirement ${r.id}.`);
    }
    case "evo.dismiss": {
      if (!String(p.note ?? "").trim()) return no(s, "A dismissal needs a reason. It is recorded, not hidden.");
      return ok({ ...s, findings: s.findings.map((x) => (x.id === id ? { ...x, state: "dismissed", note: String(p.note) } : x)) }, c, `Dismissed ${id}: ${String(p.note)}.`);
    }
    /* ---- factory operations ---- */
    case "fops.outage": {
      if (s.outage) return ok({ ...s, outage: false, alerts: s.alerts.filter((a) => !a.startsWith("Model")) }, c, "Model provider restored.");
      const alert = c.fallback ? "Model provider unavailable. Switched to the secondary model; estimated cost per task +18%." : "Model provider unavailable and no fallback route is configured. Agent work stopped.";
      return ok({ ...s, outage: true, alerts: [alert, ...s.alerts] }, c, alert, { haltAgents: !c.fallback });
    }
    case "fops.ack": return ok({ ...s, alerts: s.alerts.filter((a) => a !== p.alert) }, c, "Alert acknowledged.");
    /* ---- factory evolution ---- */
    case "fev.run": {
      const x = s.exps.find((e) => e.id === id)!;
      if (x.touchesAutonomy) return ok({ ...s, exps: s.exps.map((e) => (e.id === id ? { ...e, state: "measured", verdict: undefined } : e)) }, c, "Autonomy is not an experiment. It needs re-commissioning evidence and an explicit approval.");
      return ok({ ...s, exps: s.exps.map((e) => (e.id === id ? { ...e, state: "measured", verdict: verdict(e.metrics) } : e)) }, c, `Ran a controlled comparison of ${x.title.toLowerCase()} on 12 past tasks (scripted): ${verdict(x.metrics)}.`);
    }
    case "fev.approve": {
      const x = s.exps.find((e) => e.id === id)!; if (x.state !== "measured") return no(s, "Measure it before approving.");
      if (x.verdict === "regressed") return no(s, "The measured result regressed. It cannot be approved as it stands.");
      const v = `factory-config v1.${parseInt(s.version.split(".")[1] ?? "2", 10) + 1}`;
      const stale = x.touchesAutonomy ? "An approved autonomy level would change. Commissioning is stale until the factory is re-commissioned." : x.touchesModel ? "The model route changed. Re-commission before relying on the new route." : undefined;
      return ok({ ...s, exps: s.exps.map((e) => (e.id === id ? { ...e, state: "approved", version: v } : e)), version: v }, c, `${x.title} approved as ${v}. It is versioned and can be rolled back.${stale ? " " + stale : ""}`, { staleFactory: stale });
    }
    case "fev.rollback": {
      const x = s.exps.find((e) => e.id === id)!; if (x.state !== "approved") return no(s, "Only an approved change can be rolled back.");
      return ok({ ...s, exps: s.exps.map((e) => (e.id === id ? { ...e, state: "rolled-back" } : e)), version: "factory-config v1.2" }, c, `${x.title} rolled back to factory-config v1.2.`);
    }
    /* ---- governance ---- */
    case "fr.set": {
      const mode = p.mode as Mode, floor = Number(p.floor);
      return { s: { ...s, route: { ...s.route, mode, floor } }, notice: { text: `Routing preview set: ${mode === "reliable" ? "reliable" : "cheapest"}, minimum pass rate ${Math.round(floor * 100)}%. Not adopted.`, tone: "ok" } };
    }
    case "fr.adopt": {
      const mode = p.mode as Mode, floor = Number(p.floor);
      const why = adoptionCheck(routePicks(mode, floor));
      if (why) return no(s, `Not adopted. ${why} A cost saving does not justify a reliability regression.`);
      const v = `factory-config v1.${parseInt(s.version.split(".")[1] ?? "2", 10) + 1}`;
      const stale = "The model route changed. Re-commission before relying on the new route.";
      return ok({ ...s, route: { mode, floor, adopted: true, was: { mode: s.route.mode, floor: s.route.floor } }, version: v }, c, `Routing policy adopted as ${v}. It is versioned and can be rolled back. ${stale}`, { staleFactory: stale });
    }
    case "fr.rollback": {
      if (!s.route.adopted) return no(s, "No adopted routing policy to roll back.");
      const v = `factory-config v1.${parseInt(s.version.split(".")[1] ?? "2", 10) + 1}`;
      return ok({ ...s, route: { ...s.route, adopted: false, mode: "reliable", floor: 0.8, was: null }, version: v }, c, `Routing policy rolled back as ${v}. Work goes to the frontier tier again.`, { staleFactory: "The model route changed. Re-commission before relying on it." });
    }
    case "gov.set": {
      const cap = String(p.cap), env = p.env as Env, level = String(p.level);
      const row = c.approved.find((r) => r.cap === cap); const max = maxFor(row, env);
      const cur = (s.gov ?? fromApproved(c.approved))[cap]; if (!cur) return no(s, "Unknown capability.");
      if (lrank(level) > lrank(max)) return no(s, `${cap} in ${env}: ${level} is above what commissioning approved (${max}). Re-commission to earn a higher level.`);
      const gov = { ...(s.gov ?? fromApproved(c.approved)), [cap]: { ...cur, [env]: level } };
      return ok({ ...s, gov }, c, `${cap} in ${env} set to ${level} (ceiling ${max}). The change is recorded with who made it.`);
    }
    /* ---- heritage: rules, lineage, rollback ---- */
    case "her.rule": {
      if (!s.estate.discovered.includes("billing-batch")) return no(s, "Discover billing-batch first. Business rules cannot be confirmed for a system Loom cannot read.");
      const r = s.rules.find((x) => x.id === id); if (!r) return no(s, "No such rule.");
      const st = p.state as "confirmed" | "disputed";
      return ok({ ...s, rules: s.rules.map((x) => (x.id === id ? { ...x, state: st, by: c.role } : x)) }, c, `Rule ${id} ${st} by ${c.role}. ${st === "confirmed" ? "It is now human-confirmed, not just inferred." : "It stays disputed until someone resolves it."}`);
    }
    case "her.lineage": {
      if (!s.estate.discovered.includes("billing-batch")) return no(s, "Discover billing-batch first.");
      const h = s.lineage.find((x) => x.id === id); if (!h) return no(s, "No such hop.");
      if (h.state === "unknown") {
        const owner = String(p.owner ?? "").trim();
        if (!owner) return no(s, `${h.from} to ${h.to} has no known owner or contract. It cannot be verified until someone is named. It stays unknown.`);
        return ok({ ...s, lineage: s.lineage.map((x) => (x.id === id ? { ...x, state: "inferred", note: `Owner named: ${owner}. Not yet verified.` } : x)) }, c, `Owner named for ${h.from} to ${h.to}: ${owner}. It is now inferred, not verified.`);
      }
      return ok({ ...s, lineage: s.lineage.map((x) => (x.id === id ? { ...x, state: "verified", note: "Verified against the job log and a sample run" } : x)) }, c, `Verified data flow ${h.from} to ${h.to}.`);
    }
    case "her.rollback": {
      const step = String(p.step); const has = s.rollback.includes(step);
      return ok({ ...s, rollback: has ? s.rollback.filter((x) => x !== step) : [...s.rollback, step] }, c, `Rollback step ${has ? "reopened" : "agreed"}: ${step}.`);
    }
    /* ---- ux ---- */
    case "ux.a11y": {
      const a = s.adrs.find((x) => x.id === "adr-3");
      if (a?.state !== "approved") return no(s, "Approve the design system decision (adr-3) first. An accessibility audit needs a design to audit.");
      const res = id === "contrast" ? "failed" : "passed";
      return ok({ ...s, a11y: { ...s.a11y, [id]: res } }, c, `Accessibility check ${id}: ${res}. ${res === "failed" ? "The proposed accent on a light surface is 3.6:1; AA needs 4.5:1." : ""}`);
    }
    case "ux.fix": {
      if (s.a11y.contrast !== "failed") return no(s, "Nothing to fix: the contrast check has not failed.");
      return ok({ ...s, a11y: { ...s.a11y, contrast: "passed" } }, c, "Accent token darkened to 4.8:1 on light surfaces. Re-checked: passed. The token change goes to the design system owner for review.");
    }
    /* ---- registry ---- */
    case "reg.create": {
      const name = String(p.name ?? "").trim(); const profiles = (p.profiles as Profile[]) ?? [];
      if (!name) return no(s, "A factory needs a name.");
      if (!profiles.length) return no(s, "Choose at least one profile.");
      if (s.factories.some((f) => f.name === name)) return no(s, "A factory with that name exists.");
      return ok({ ...s, factories: [...s.factories, { id: `fac-${s.factories.length + 1}`, name, profiles, state: "Designed", blueprint: "none yet", note: "New. Run discovery and assessment to plan it." }] }, c, `Registered factory ${name} (${profiles.join(" + ")}) as Designed.`);
    }
    case "reg.retire": {
      const f = s.factories.find((x) => x.id === id); if (!f) return no(s, "No such factory.");
      if (f.id === s.active) return no(s, "This is the factory you are working in. Finish or hand over its work before decommissioning it.");
      if (!String(p.reason ?? "").trim()) return no(s, "Decommissioning needs a reason.");
      return ok({ ...s, factories: s.factories.map((x) => (x.id === id ? { ...x, state: "Decommissioned", reason: String(p.reason) } : x)) }, c, `${f.name} decommissioned: ${String(p.reason)}.`);
    }
    default: return no(s, `Unknown operation ${op}.`);
  }
}
