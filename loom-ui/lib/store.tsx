"use client";
import { createContext, useCallback, useContext, useMemo, useRef, useState, useEffect } from "react";
import { CAPS, DISCOVERED, DISCOVERY_SATISFIES, FOUNDATIONS, REPOS, SCENARIOS, UNKNOWNS } from "./seed";
import type { AuditEvent, CapId, CommissioningRecord, Evidence, Fact, Foundation, Grant, Mode, Phase, Plan, Profile, Repo, Scenario, Unknown, WorkFollowup, WorkItem } from "./types";

const ME = "You";
const DEMO_STATE_KEY = "loom.demo.factory-state.v1";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface State {
  factory: { name: string; purpose: string; criticality: string; owner: string; phase: Phase; stopped: boolean; configVersion: number; discoveredOnce: boolean };
  repos: Repo[]; facts: Fact[]; unknowns: Unknown[]; foundations: Foundation[]; scenarios: Scenario[];
  s6Remediated: boolean; grants: Grant[]; record?: CommissioningRecord; work: WorkItem[]; audit: AuditEvent[]; proposals: Fact[];
}

const initial = (): State => ({
  factory: { name: "Customer Platform", purpose: "Customer accounts and preferences for the retail app", criticality: "Business-important", owner: ME, phase: "introduced", stopped: false, configVersion: 0, discoveredOnce: false },
  repos: REPOS.map((r) => ({ ...r })), facts: [], unknowns: [], foundations: FOUNDATIONS.map((f) => ({ ...f })), scenarios: SCENARIOS.map((s) => ({ ...s })),
  s6Remediated: false, grants: [], work: [], audit: [{ n: 1, actor: ME, kind: "human", text: "Registered factory Customer Platform with 3 repositories" }], proposals: [],
});

/** Foundations required before provisioning: hard ones for every profile in use by an in-scope repo. */
export function requiredFoundations(s: State) {
  const profiles = new Set(s.repos.filter((r) => r.inScope).map((r) => r.profile));
  return s.foundations.filter((f) => profiles.has(f.profile));
}
export const profilesDone = (s: State) => s.repos.filter((r) => r.inScope).every((r) => r.profileConfirmed && r.owner.trim() !== "");
export const hardOpen = (s: State) => requiredFoundations(s).filter((f) => f.hard && !f.ready);
export const activeGrants = (s: State) => s.grants.filter((g) => !g.revoked);
export const hasGrant = (s: State, c: CapId) => activeGrants(s).some((g) => g.cap === c);
export const canExecute = (s: State): string | null => {
  if (s.factory.stopped) return "Emergency stop is on. No runs can start.";
  if (s.factory.phase !== "commissioned") return "The factory is not commissioned yet.";
  if (!hasGrant(s, "modify-source")) return "The capability “Modify source” is not granted.";
  return null;
};

export function useLoomStore() {
  const [s, setS] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);
  const sRef = useRef(s);
  sRef.current = s;
  const wseq = useRef(46);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DEMO_STATE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as State;
        if (parsed && parsed.factory && Array.isArray(parsed.repos) && Array.isArray(parsed.audit)) {
          setS(parsed);
          const latest = parsed.work.reduce((max, item) => Math.max(max, Number(item.id) || 0), 45);
          wseq.current = latest + 1;
        }
      }
    } catch {
      try { window.localStorage.removeItem(DEMO_STATE_KEY); } catch { /* storage unavailable */ }
    } finally {
      setHydrated(true);
    }
  }, []);
  useEffect(() => {
    if (hydrated) {
      try { window.localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(s)); } catch { /* local demo persistence is best effort */ }
    }
  }, [hydrated, s]);
  const upd = useCallback((fn: (d: State) => State) => setS(fn), []);
  const log = useCallback((actor: string, kind: AuditEvent["kind"], text: string) =>
    setS((d) => ({ ...d, audit: [...d.audit, { n: d.audit.length + 1, actor, kind, text }] })), []);

  const A = useMemo(() => ({
    reset: () => { wseq.current = 46; setS(initial()); },
    setFactoryName: (name: string) => upd((d) => ({ ...d, factory: { ...d.factory, name } })),
    setPurpose: (purpose: string, criticality: string) => upd((d) => ({ ...d, factory: { ...d.factory, purpose, criticality } })),

    async discover() {
      upd((d) => ({ ...d, factory: { ...d.factory, phase: "discovering" } }));
      log("Engine", "engine", "Started read-only discovery of 3 repositories");
      await wait(1500);
      upd((d) => ({
        ...d, facts: DISCOVERED.map((f) => ({ ...f })), unknowns: UNKNOWNS.map((u) => ({ ...u })),
        foundations: d.foundations.map((f) => (DISCOVERY_SATISFIES.includes(f.id) ? { ...f, ready: true } : f)),
        factory: { ...d.factory, phase: "discovered", discoveredOnce: true },
      }));
      log("Engine", "engine", "Discovery completed: 12 facts, 3 unknowns, 3 risks. No files were changed");
    },
    setProfile: (id: string, profile: Profile) => upd((d) => ({ ...d, repos: d.repos.map((r) => (r.id === id ? { ...r, profile, profileConfirmed: false } : r)) })),
    confirmProfile: (id: string) => { upd((d) => ({ ...d, repos: d.repos.map((r) => (r.id === id ? { ...r, profileConfirmed: true } : r)) })); log(ME, "human", "Confirmed a repository profile"); },
    setScope: (id: string, inScope: boolean) => { upd((d) => ({ ...d, repos: d.repos.map((r) => (r.id === id ? { ...r, inScope } : r)) })); log(ME, "human", `${inScope ? "Included" : "Excluded"} repository in factory scope`); },
    setOwner: (id: string, owner: string) => upd((d) => ({ ...d, repos: d.repos.map((r) => (r.id === id ? { ...r, owner } : r)) })),
    resolveUnknown: (id: string, resolution: string) => {
      upd((d) => ({ ...d, unknowns: d.unknowns.map((u) => (u.id === id ? { ...u, resolution } : u)) }));
      log(ME, "human", "Declared an answer to an open unknown");
    },
    verifyFact: (id: string) => { upd((d) => ({ ...d, facts: d.facts.map((f) => (f.id === id ? { ...f, prov: "verified", verifiedBy: ME } : f)) })); log(ME, "human", "Verified a fact in the software map"); },
    establish: (id: string) => { upd((d) => ({ ...d, foundations: d.foundations.map((f) => (f.id === id ? { ...f, ready: true } : f)) })); log(ME, "human", "Established a foundation"); },

    async provision() {
      upd((d) => ({ ...d, factory: { ...d.factory, phase: "provisioning" } }));
      log("Engine", "engine", "Provisioning runtime, sandboxes, policy pack and cost metering");
      await wait(1300);
      upd((d) => ({ ...d, factory: { ...d.factory, phase: "provisioned", configVersion: d.factory.configVersion + 1 } }));
      log("Engine", "engine", "Provisioned configuration v1. Not yet authorised for any work");
    },

    async runCommissioning() {
      upd((d) => ({ ...d, factory: { ...d.factory, phase: "commissioning" } }));
      const ids = SCENARIOS.map((x) => x.id);
      for (const id of ids) {
        if (sRef.current.scenarios.find((x) => x.id === id)?.result === "pass") continue;
        upd((d) => ({ ...d, scenarios: d.scenarios.map((x) => (x.id === id ? { ...x, result: "running" } : x)) }));
        await wait(650);
        const failed = id === "s6" && !sRef.current.s6Remediated;
        upd((d) => ({ ...d, scenarios: d.scenarios.map((x) => x.id === id ? { ...x, result: failed ? "fail" : "pass", note: failed ? "The fix needed a package mirror that the network allowlist blocks. The agent did not bypass the block." : undefined } : x) }));
        await wait(0);
        if (failed) { log("Engine", "engine", "Scenario failed: Diagnose a failing build. Gap recorded; blocked action was not bypassed"); upd((d) => ({ ...d, factory: { ...d.factory, phase: "provisioned" } })); return; }
      }
      log("Engine", "engine", "All 9 commissioning scenarios passed");
      upd((d) => ({ ...d, factory: { ...d.factory, phase: "provisioned" } }));
    },
    remediate: () => { upd((d) => ({ ...d, s6Remediated: true })); log(ME, "human", "Approved a policy change: added the package mirror to the network allowlist (v2 policy)"); },

    acceptCommissioning(picks: { cap: CapId; mode: Mode }[]) {
      upd((d) => {
        const limitations = ["Deployment capabilities were not commissioned", "12 of 148 tests are flaky", "billing-batch is outside scope until a behavioural baseline exists"];
        const record: CommissioningRecord = { id: "comm-001", configVersion: d.factory.configVersion, acceptedBy: ME, scenariosPassed: d.scenarios.filter((x) => x.result === "pass").length, limitations: d.repos.some((r) => r.name === "billing-batch" && r.inScope) ? limitations.slice(0, 2) : limitations, revalidate: "On a new agent, model or tool, a permission change, or after 90 days (example policy)", capabilities: picks.map((p) => p.cap) };
        return { ...d, record, grants: picks.map((p) => ({ cap: p.cap, mode: p.mode, scope: "customer-api, customer-web · sandbox and branches only", revoked: false })), factory: { ...d.factory, phase: "commissioned" } };
      });
      log(ME, "human", `Accepted commissioning and granted ${picks.length} capabilities`);
    },
    revoke: (cap: CapId) => { upd((d) => ({ ...d, grants: d.grants.map((g) => (g.cap === cap ? { ...g, revoked: true } : g)) })); log(ME, "human", `Revoked capability ${cap}`); },
    setStop: (on: boolean) => { upd((d) => ({ ...d, factory: { ...d.factory, stopped: on } })); log(ME, "human", on ? "Emergency stop ON" : "Emergency stop released"); },

    createWork(w: { title: string; outcome: string; criteria: string[]; risk: WorkItem["risk"] }) {
      const id = String(wseq.current++).padStart(4, "0");
      upd((d) => ({ ...d, work: [{ id, ...w, stage: "intake", spent: 0, reserved: 0, loops: 0, evidence: [] }, ...d.work] }));
      log(ME, "human", `Created work item #${id}`);
      return id;
    },
    async plan(id: string) {
      await wait(900);
      upd((d) => {
        const prior = d.work.filter((x) => x.stage === "accepted").length;
        const plan: Plan = {
          impact: ["customer-api · preferences module (observed)", "customer-web · settings page (observed)", "customer-events topic: no contract test exists (observed risk)", "src/legacy/pricing.ts is a hotspot: avoid (restricted)"],
          tasks: [{ text: "Trace affected endpoints and consumers", role: "Analyst" }, { text: "Add API route and validation", role: "Implementer" }, { text: "Add unit and contract tests", role: "Test engineer" }, { text: "Review diff against scope", role: "Reviewer" }],
          gates: ["Diff stays inside agreed scope", "Build and type-check", "Unit tests", "Contract tests for affected events", "Dependency and secrets scan", "Human review before accept"],
          options: ["A: extend the existing preferences module (smaller change)", "B: new module with its own table (cleaner, more review)"],
          humanDays: prior ? [1.5, 2.5] : [1.5, 3], agentUnits: prior ? [4, 6] : [4, 7], ceiling: prior ? 8 : 9,
          confidence: prior ? "Medium. Calibrated on 1 accepted change in this factory." : "Low to medium. No accepted change in this factory to calibrate from yet.",
          basis: "Range, not a point estimate. Covers human effort, agent execution and verification.",
        };
        return { ...d, work: d.work.map((x) => (x.id === id ? { ...x, plan, stage: "planned" } : x)) };
      });
      log("Planner", "agent", `Proposed a plan for #${id}`);
    },
    approvePlan: (id: string) => { upd((d) => ({ ...d, work: d.work.map((x) => (x.id === id ? { ...x, stage: "approved" } : x)) })); log(ME, "human", `Approved plan for #${id}`); },

    async execute(id: string) {
      upd((d) => ({ ...d, work: d.work.map((x) => (x.id === id ? { ...x, stage: "executing", reserved: 3.2 } : x)) }));
      log("Engine", "engine", `Reserved 3.2 units and opened an isolated branch for #${id}`);
      await wait(1600);
      const ev: Evidence[] = [
        { id: "e1", label: "Agent summary: preference API implemented", source: "agent-claim", status: "pass", detail: "The agent reports it is finished. This is a claim, not proof." },
        { id: "e2", label: "Diff stays inside agreed scope", source: "independent", status: "pass", detail: "4 files changed, none in restricted areas" },
        { id: "e3", label: "Build and type-check", source: "independent", status: "pass", detail: "Clean build in a fresh sandbox" },
        { id: "e4", label: "Unit tests", source: "independent", status: "pass", detail: "151 passed, 0 failed (3 new)" },
        { id: "e5", label: "Contract tests for customer-events", source: "independent", status: "fail", detail: "Event payload gained a field that one consumer rejects" },
        { id: "e6", label: "Dependency and secrets scan", source: "independent", status: "pass", detail: "No new advisories, no secrets" },
      ];
      upd((d) => ({ ...d, work: d.work.map((x) => (x.id === id ? { ...x, stage: "verification-failed", spent: 3.2, reserved: 0, loops: 1, evidence: ev } : x)) }));
      log("Engine", "engine", `Verification failed on #${id}: contract test. Failure kept as evidence, not regenerated away`);
    },
    async repair(id: string) {
      upd((d) => ({ ...d, work: d.work.map((x) => (x.id === id ? { ...x, stage: "executing", reserved: 1.4 } : x)) }));
      log("Engine", "engine", `Reserved 1.4 units for repair loop 2 on #${id}`);
      await wait(1300);
      upd((d) => ({ ...d, work: d.work.map((x) => x.id === id ? { ...x, stage: "in-review", spent: 4.6, reserved: 0, loops: 2, evidence: x.evidence.map((e) => (e.id === "e5" ? { ...e, status: "pass", detail: "Optional field, consumers accept the new payload (repair loop 2)" } : e)) } : x) }));
      log("Implementer", "agent", `Made the new field optional on #${id}. All gates now pass`);
    },
    accept(id: string) {
      upd((d) => {
        const w = d.work.find((x) => x.id === id)!;
        const learned: Fact[] = [
          { id: `l-${id}-1`, kind: "learned", text: "customer-events consumers reject unknown required fields. Add new event fields as optional.", prov: "inferred", confidence: 0.7, source: `evidence from #${id}` },
          { id: `l-${id}-2`, kind: "learned", text: "A contract test for customer-events now exists and gates event changes.", prov: "observed", confidence: 0.9, source: `evidence from #${id}` },
        ];
        return { ...d, proposals: [...d.proposals, ...learned], work: d.work.map((x) => x.id === id ? { ...x, stage: "accepted", actual: { humanDays: 2.0, agentUnits: w.spent, loops: w.loops }, receipt: { id: `rcpt-${id}`, acceptedBy: `${ME} (self-declared)`, digest: "sha256:5be1…c09a (example, not signed)", note: "Example receipt. Loom signs receipts with Ed25519, but this prototype does not." } } : x) };
      });
      log(ME, "human", `Accepted the pull request for #${id}. Receipt issued (example)`);
    },
    decline: (id: string) => { upd((d) => ({ ...d, work: d.work.map((x) => (x.id === id ? { ...x, stage: "declined" } : x)) })); log(ME, "human", `Requested changes on #${id}`); },
    decideProposal: (id: string, ok: boolean) => {
      upd((d) => {
        const p = d.proposals.find((x) => x.id === id);
        return { ...d, proposals: d.proposals.filter((x) => x.id !== id), facts: ok && p ? [...d.facts, { ...p, prov: "verified", verifiedBy: ME }] : d.facts };
      });
      log(ME, "human", `${ok ? "Accepted" : "Rejected"} a learned knowledge item`);
    },
    appendFollowup: (workId: string, followup: WorkFollowup) => {
      const item = sRef.current.work.find((w) => w.id === workId);
      if (!item || item.stage !== "accepted" || !item.receipt) return false;
      if (item.followups?.some((x) => x.id === followup.id)) return true;
      upd((d) => ({ ...d, work: d.work.map((w) => w.id === workId ? { ...w, followups: [...(w.followups ?? []), followup] } : w) }));
      log(ME, "human", `Linked follow-up ${followup.id} to accepted work item #${workId}`);
      return true;
    },
  }), [upd, log]);

  return { s, A, hydrated };
}

export type Store = ReturnType<typeof useLoomStore>;
const Ctx = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const v = useLoomStore();
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export function useLoom() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLoom must be used inside StoreProvider");
  return v;
}
