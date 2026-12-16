"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { decide, FACTORY_LAYOUT, ORG_LAYOUT, resolveLayout, ROLES, type ResolvedLayout } from "./policy";
import { AGENTS, EVIDENCE, EXTENSIONS, PLAN, REPO, UNKNOWNS } from "./data";
import {
  alternatives, assess, autonomy, buildBlueprint, CHECKS, DEFAULT_DRIVERS, evalCheck, gates as computeGates, initialProv, PROV, presetFactory, provLayers, stepError, unmetFor,
  type Acceptance, type AutoRow, type Blueprint, type CheckResult, type Drivers, type Gate, type GateEnv, type ProvState,
} from "./factory-data";
import {
  ACCEPTED, APIREF_V2, buildPackage, CLAIMS, coldStart, DOCS, EVIDENCE as KEVIDENCE, GUIDE_FIX, ingestedSources, initialKn, knCtx, lineDiff, PIPELINE, presetKnowledge, RUNBOOK_BODY, REVS, type Doc, type KnState, type KState, type Rev,
} from "./knowledge-data";
import type {
  Action, Decision, Evidence, EvState, ExtensionManifest, LayoutDef, Message, PendingApproval, Plan, RoleId,
  TaskState, TimelineEvent, ViewId,
} from "./types";

/* ---------------- state slices ---------------- */
export interface FactoryState {
  drivers: Drivers; assessedWith: Drivers | null; altId: string | null; blueprints: Blueprint[];
  prov: Record<string, ProvState>; provVersion: number; busy: string | null;
  results: Record<string, CheckResult>; stageRun: Record<number, boolean>; running: number | null; acceptance: Acceptance | null; preset: boolean;
}
export interface WorkspaceState {
  scope: "factory" | "work" | "knowledge"; view: ViewId; node: string | null; impact: string | null; rightTab: string; navDrawer: boolean; ctxDrawer: boolean; ctxDock: boolean;
  evidenceId: string | null; talkTo: string; attachments: { name: string; kind: "file" | "screenshot" }[]; input: string;
}
export interface PrefsState { role: RoleId; individual: LayoutDef; leftW: number; rightW: number; theme: "dark" | "light"; notice: string | null; navMore: boolean }
export interface DomainState {
  messages: Message[]; analysis: "idle" | "running" | "done" | "failed"; resolved: string[];
  plan: Plan | null; planStatus: "none" | "draft" | "approved";
  stage: "empty" | "analysed" | "plan-draft" | "plan-approved" | "executing" | "executed" | "verifying" | "verified" | "delivered";
  evidence: Evidence[]; reviewed: string[]; decisions: Decision[]; learned: boolean; delivery: "none" | "ready" | "approved";
  cost: number; ext: string[]; audit: { at: string; who: string; action: string; allowed: boolean; reason: string }[];
}
export interface RuntimeState {
  status: "idle" | "running" | "paused" | "blocked" | "done" | "cancelled"; step: number; timeline: TimelineEvent[];
  pending: PendingApproval | null; blockedReason: string | null; rejected: boolean;
  tasks: Record<string, { state: TaskState; agent: string }>;
}

const EMPTY_LAYOUT: LayoutDef = { id: "ind", name: "My layout", level: "individual" };
import { initialLc, NEED, type Ctx as LcCtx, type Factory, type Lc } from "./lifecycle-data";
import { switchVerdict } from "./switch";
import { reduce as lcReduce } from "./lifecycle-rules";
import { useLoom } from "../store";

const clock = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

const greeting: Message = {
  id: 1, from: "loom", who: "Loom",
  text: "I am Loom. Tell me what you want to achieve with this factory. I can read a repository, plan a change, run agents and show you the evidence.",
  links: [{ label: "Understand this repository", send: "Understand this repository" }],
};

const initialDomain = (): DomainState => ({
  messages: [greeting], analysis: "idle", resolved: [], plan: null, planStatus: "none", stage: "empty",
  evidence: clone(EVIDENCE), reviewed: [], decisions: [
    { id: "d0", title: "ADR-007: cursor pagination for list endpoints", why: "Existing decision. Offset paging caused slow queries at scale.", by: "Architecture group", at: "last month", recorded: true },
  ], learned: false, delivery: "none", cost: 0, ext: ["api-management"], audit: [],
});
const initialFactory = (): FactoryState => ({ drivers: DEFAULT_DRIVERS, assessedWith: null, altId: null, blueprints: [], prov: initialProv(DEFAULT_DRIVERS), provVersion: 1, busy: null, results: {}, stageRun: {}, running: null, acceptance: null, preset: false });
const initialRuntime = (): RuntimeState => ({ status: "idle", step: 0, timeline: [], pending: null, blockedReason: null, rejected: false, tasks: {} });

/* ---------------- scripted execution (MOCK: no agent runs) ---------------- */
type Step = {
  agent: string; kind: TimelineEvent["kind"]; text: string; task?: string; taskState?: TaskState; cost: number;
  evidence?: { id: string; state: EvState; log?: string[] }; gate?: boolean; done?: boolean; evidenceLink?: string;
};
const SCRIPT: Step[] = [
  { agent: "builder", kind: "activity", text: "Reading src/api/handlers/customers.ts and the 3 tests that cover it.", task: "T1", taskState: "running", cost: 0.3 },
  { agent: "builder", kind: "activity", text: "Adding bounds validation (1–100). Keeping the default at 50.", task: "T1", cost: 0.4 },
  { agent: "builder", kind: "claim", text: "I have added the validation. T1 is complete.", task: "T1", taskState: "claimed", cost: 0.2 },
  { agent: "system", kind: "verified", text: "Build and type check passed (tsc, 0 errors). T1 verified.", task: "T1", taskState: "verified", cost: 0.1, evidence: { id: "e-build", state: "passed" }, evidenceLink: "e-build" },
  { agent: "builder", kind: "approval", text: "I need to change contracts/openapi.yaml. That is a public contract, so I am asking before I touch it.", task: "T2", taskState: "running", cost: 0.2, gate: true },
  { agent: "builder", kind: "claim", text: "Contract updated with the bounds and the 422 response. T2 is complete.", task: "T2", taskState: "claimed", cost: 0.3 },
  { agent: "system", kind: "verified", text: "OpenAPI lint passed. T2 verified.", task: "T2", taskState: "verified", cost: 0.1 },
  { agent: "builder", kind: "activity", text: "Writing unit tests and contract tests for 0, -1, 101 and the default.", task: "T3", taskState: "running", cost: 0.5 },
  { agent: "builder", kind: "claim", text: "All tests pass. T3 is complete.", task: "T3", taskState: "claimed", cost: 0.2 },
  { agent: "system", kind: "blocker", text: "Contract test FAILED. The customer-web pact expects a 200 with 50 items when limit is missing; the build returned 422. The agent's claim was wrong.", task: "T3", taskState: "failed", cost: 0.1, evidence: { id: "e-contract", state: "failed", log: ["$ npm run pact:verify", "FAIL  customer-web / GET /customers (no limit)", "expected 200, got 422"] }, evidenceLink: "e-contract" },
  { agent: "loom", kind: "coordination", text: "Routing the failure to Builder with the pact interaction as context. No new agent needed.", task: "T3", cost: 0.1 },
  { agent: "builder", kind: "activity", text: "Fix: treat a missing limit as 50; return 422 only when a limit is given and out of range.", task: "T3", taskState: "running", cost: 0.4 },
  { agent: "system", kind: "verified", text: "Unit 24/24 and contract 6/6 pass. T3 verified.", task: "T3", taskState: "verified", cost: 0.1, evidence: { id: "e-contract", state: "passed", log: ["$ npm run pact:verify", "6 interactions, 0 failures"] }, evidenceLink: "e-contract" },
  { agent: "loom", kind: "coordination", text: "Execution finished. T4 (independent verification) waits for you to start it. Please inspect the code first.", cost: 0.1, done: true },
];

/* ---------------- context ---------------- */
export interface Verdict { allow: boolean; reason: string }
export interface JourneyContext { id: string; title: string; outcome: string; stage: string; factoryName: string; factoryPhase: string; receipt?: string; followups: NonNullable<import("../types").WorkItem["followups"]> }
export interface Wb {
  ws: WorkspaceState; prefs: PrefsState; dom: DomainState; rt: RuntimeState; fac: FactoryState; kn: KnState; lc: Lc; journey: JourneyContext | null; lcc: LcCtx; lcNote: { text: string; tone?: "blocked" | "ok"; n: number } | null; autonomyRows: AutoRow[]; gates: Gate[]; layout: ResolvedLayout;
  policyFeedback: string | null; extensions: ExtensionManifest[]; can: (a: Action) => Verdict;
  act: {
    setView(v: ViewId): void; setScope(s: "factory" | "knowledge" | "work"): void; selectNode(id: string | null): void; setImpact(id: string | null): void; setRightTab(t: string): void;
    drawer(which: "nav" | "ctx", open: boolean): void; openEvidence(id: string | null): void; setInput(s: string): void; setTalkTo(id: string): void;
    attach(name: string, kind: "file" | "screenshot"): void; removeAttachment(i: number): void;
    send(text: string, capability?: string): void; confirmUnknown(id: string): void; editPlan(f: (p: Plan) => Plan): void; approvePlan(): void; startExecution(): void;
    runtime(op: "pause" | "resume" | "cancel" | "reset"): void; decideApproval(ok: boolean): void; provideContext(t: string): void; reassign(task: string, agent: string): void;
    reviewFile(path: string): void; runVerification(): void; approveDelivery(): void; remember(title: string, why: string): void;
    toggleExtension(id: string): void; setRole(r: RoleId): void; setIndividual(f: (l: LayoutDef) => LayoutDef): void; resetLayout(): void;
    setDriver(p: Partial<Drivers>): void; runAssessment(): void; chooseBlueprint(id: string): void; provision(id: string): void; setProvConfig(id: string, key: string, v: string): void; descope(): void;
    ingest(): void; saveDraft(id: string, body: string, note: string): void; docState(id: string, st: KState): void; generateDoc(kind: "runbook" | "arch" | "change"): void; newDoc(title: string, type: string, body: string): string | null; confirmClaim(id: string): void;
    validateKnowledge(): void; setRev(r: Rev): void; buildContext(agent: string): void; runColdStart(): void; resolveConflict(): void; comment(id: string, text: string): void; recordUpdate(): void;
    lc(op: string, payload?: Record<string, unknown>): void; switchFactory(id: string): void;
    runStage(n: number): void; runAllStages(): void; recommission(): void; acceptFactory(): void;
    setWidths(l?: number, r?: number): void; setTheme(t: "dark" | "light"): void; toggleNavMore(): void; toggleDock(): void; understand(repo: string): void; createPlan(): void;
  };
}
const Ctx = createContext<Wb | null>(null);
export const useWb = () => { const c = useContext(Ctx); if (!c) throw new Error("useWb outside WbProvider"); return c; };
const DEMO_WB_STATE_KEY = "loom.demo.workbench-state.v1";
const DEEPLINK_VIEWS: ViewId[] = ["l-ops", "l-evolve", "l-req", "outcome-order"];
const viewScope = (view: ViewId, current: WorkspaceState["scope"]): WorkspaceState["scope"] =>
  view.startsWith("f-") ? "factory" : view.startsWith("k-") ? "knowledge" : view === "conversation" ? current : "work";

function writeViewToUrl(view: ViewId, method: "pushState" | "replaceState") {
  const url = new URL(window.location.href);
  url.searchParams.set("wbView", view);
  window.history[method](window.history.state, "", url);
}

function requestedViewFromUrl(): ViewId | null {
  const params = new URLSearchParams(window.location.search);
  const linkedView = params.get("wbView");
  if (linkedView && /^[a-z][a-z0-9-]{0,63}$/.test(linkedView)) return linkedView;
  const legacyView = params.get("view");
  return legacyView && DEEPLINK_VIEWS.includes(legacyView) ? legacyView : null;
}

export function WbProvider({ children }: { children: React.ReactNode }) {
  const { s: loomState, A: loomActions, hydrated: loomHydrated } = useLoom();
  const [policyFeedback, setPolicyFeedback] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<PrefsState>({ role: "owner", individual: EMPTY_LAYOUT, leftW: 232, rightW: 340, theme: "dark", notice: null, navMore: false });
  const [ws, setWs] = useState<WorkspaceState>({ scope: "factory", view: "c-plane", node: null, impact: null, rightTab: "context", navDrawer: false, ctxDrawer: false, ctxDock: false, evidenceId: null, talkTo: "loom", attachments: [], input: "" });
  const [dom, setDom] = useState<DomainState>(initialDomain);
  const [rt, setRt] = useState<RuntimeState>(initialRuntime);
  const [fac, setFac] = useState<FactoryState>(initialFactory);
  const [kn, setKn] = useState<KnState>(initialKn);
  const [lc, setLc] = useState<Lc>(initialLc);
  const [journeyId, setJourneyId] = useState<string | null>(null);
  const [lcNote, setLcNote] = useState<{ text: string; tone?: "blocked" | "ok"; n: number; keep?: boolean } | null>(null);
  const [stateLoaded, setStateLoaded] = useState(false);
  const restored = useRef(false);
  const all = useRef({ prefs, ws, dom, rt, fac, kn, lc });
  all.current = { prefs, ws, dom, rt, fac, kn, lc };
  const ids = useRef({ msg: 10, ev: 1 });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  useEffect(() => {
    if (!loomHydrated) return;
    try {
      const requestedView = requestedViewFromUrl();
      const changeId = new URLSearchParams(window.location.search).get("change");
      if (changeId) setJourneyId(changeId);
      const raw = localStorage.getItem(DEMO_WB_STATE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.ws && saved?.dom && saved?.rt && saved?.fac && saved?.kn && saved?.lc) {
          restored.current = true;
          setWs({ ...saved.ws, ...(requestedView ? { scope: viewScope(requestedView, saved.ws.scope), view: requestedView } : {}), input: "", attachments: [], navDrawer: false, ctxDrawer: false });
          setDom(saved.dom);
          setRt(saved.rt);
          setFac(saved.fac);
          setKn(saved.kn);
          setLc(saved.lc);
          setJourneyId(changeId ?? saved.journeyId ?? null);
          ids.current.msg = Math.max(10, ...(saved.dom.messages ?? []).map((m: Message) => m.id));
          ids.current.ev = Math.max(1, ...(saved.rt.timeline ?? []).map((e: TimelineEvent) => e.id));
        }
      }
      if (requestedView && !restored.current) setWs((w) => ({ ...w, scope: viewScope(requestedView, w.scope), view: requestedView, navDrawer: false, ctxDrawer: false }));
    } catch {
      try { localStorage.removeItem(DEMO_WB_STATE_KEY); } catch { /* storage unavailable */ }
    } finally {
      setStateLoaded(true);
    }
  }, [loomHydrated]);
  useEffect(() => {
    if (!stateLoaded || window.location.pathname !== "/workbench") return;
    writeViewToUrl(ws.view, "replaceState");
    const onPopState = () => {
      const next = requestedViewFromUrl();
      if (next) setWs((w) => ({ ...w, view: next, scope: viewScope(next, w.scope), navDrawer: false, ctxDrawer: false }));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [stateLoaded]);
  const linkedItem = journeyId ? loomState.work.find((w) => w.id === journeyId) : undefined;
  const journey: JourneyContext | null = linkedItem ? { id: linkedItem.id, title: linkedItem.title, outcome: linkedItem.outcome, stage: linkedItem.stage, factoryName: loomState.factory.name, factoryPhase: loomState.factory.phase, receipt: linkedItem.receipt?.id, followups: linkedItem.followups ?? [] } : null;
  // A status message belongs to the screen that raised it. `keep` carries one across a deliberate redirect.
  useEffect(() => { setLcNote((n) => (n?.keep ? { ...n, keep: false } : null)); }, [ws.view]);

  // `?factory=ready` skips setup with a clearly labelled preset so the work journey can be tried directly
  useEffect(() => {
    try {
      if (restored.current) return;
      if (new URLSearchParams(window.location.search).get("factory") !== "ready") return;
      const pk = presetKnowledge(clock()); const pr = presetFactory(DEFAULT_DRIVERS, clock(), knCtx(pk));
      setKn(pk);
      const alt = alternatives(DEFAULT_DRIVERS).find((a) => a.id === "hybrid")!;
      setFac((f) => ({ ...f, preset: true, assessedWith: DEFAULT_DRIVERS, altId: "hybrid", blueprints: [buildBlueprint(alt, 1, "Preset", clock())], ...pr }));
      const requestedView = requestedViewFromUrl();
      setWs((w) => ({ ...w, scope: viewScope(requestedView ?? "conversation", "work"), view: requestedView ?? "conversation" }));
      push({ from: "system", who: "Factory", text: "Preset: this factory, its knowledge and its commissioning are shown pre-filled. Setup was skipped, not performed. See the gates in Commissioning." });
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!stateLoaded) return;
    try {
      const safeWorkspace = { ...ws, input: "", attachments: [], navDrawer: false, ctxDrawer: false };
      localStorage.setItem(DEMO_WB_STATE_KEY, JSON.stringify({ ws: safeWorkspace, dom, rt, fac, kn, lc, journeyId }));
    } catch { /* local demo persistence is best effort */ }
  }, [stateLoaded, ws, dom, rt, fac, kn, lc, journeyId]);

  // Preferences and demo workbench progress survive reloads in this browser only.
  useEffect(() => {
    try {
      const raw = localStorage.getItem("loom.wb.prefs");
      if (raw) { const p = JSON.parse(raw); setPrefs((x) => ({ ...x, role: p.role in ROLES ? p.role : x.role, theme: p.theme === "light" ? "light" : "dark", leftW: p.leftW ?? x.leftW, rightW: p.rightW ?? x.rightW, individual: p.individual ?? x.individual })); }
    } catch { /* storage unavailable: fine */ }
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", prefs.theme === "dark");
    try { localStorage.setItem("loom.wb.prefs", JSON.stringify({ role: prefs.role, theme: prefs.theme, leftW: prefs.leftW, rightW: prefs.rightW, individual: prefs.individual })); } catch { /* ignore */ }
  }, [prefs.role, prefs.theme, prefs.leftW, prefs.rightW, prefs.individual]);

  const layout = useMemo(() => resolveLayout([ORG_LAYOUT, FACTORY_LAYOUT, ROLES[prefs.role].template, prefs.individual]), [prefs.role, prefs.individual]);
  const gateList = useMemo(() => computeGates(fac.results, fac.acceptance, fac.provVersion, fac.drivers), [fac.results, fac.acceptance, fac.provVersion, fac.drivers]);
  const extensions = EXTENSIONS;
  const autonomyRows = useMemo(() => autonomy(fac.results, gateList, fac.drivers), [fac.results, gateList, fac.drivers]);
  const can = useCallback((a: Action) => decide(prefs.role, a), [prefs.role]);

  /* ---- helpers ---- */
  const push = (m: Omit<Message, "id">): number => { const id = ++ids.current.msg; setDom((d) => ({ ...d, messages: [...d.messages, { ...m, id }] })); return id; };
  const patchMsg = (id: number, f: (m: Message) => Message) => setDom((d) => ({ ...d, messages: d.messages.map((m) => (m.id === id ? f(m) : m)) }));
  const loom = (text: string, links?: Message["links"], tone?: Message["tone"]) => push({ from: "loom", who: "Loom", text, links, tone });
  const guard = (a: Action, say = true): boolean => {
    const { role } = all.current.prefs; const v = decide(role, a);
    setDom((d) => ({ ...d, audit: [{ at: clock(), who: ROLES[role].label, action: a, allowed: v.allow, reason: v.reason }, ...d.audit].slice(0, 40) }));
    if (!v.allow && say) {
      setPolicyFeedback(v.reason);
      push({ from: "system", who: "Policy", text: v.reason, tone: "blocked" });
    }
    return v.allow;
  };
  const ev = (e: Omit<TimelineEvent, "id" | "at">) => setRt((r) => ({ ...r, timeline: [...r.timeline, { ...e, id: ++ids.current.ev, at: clock() }] }));
  const setEvidence = (id: string, state: EvState, log?: string[]) =>
    setDom((d) => ({ ...d, evidence: d.evidence.map((e) => (e.id === id ? { ...e, state, log: log ?? e.log } : e)) }));
  const view = (v: ViewId, scopeOverride?: WorkspaceState["scope"]) => {
    if (all.current.ws.view !== v && stateLoaded && typeof window !== "undefined" && window.location.pathname === "/workbench") writeViewToUrl(v, "pushState");
    setWs((w) => ({ ...w, view: v, scope: scopeOverride ?? viewScope(v, w.scope), ctxDrawer: false, navDrawer: false }));
  };

  /* ---- repository understanding ---- */
  const understand = (repo: string) => {
    if (!guard("explore")) return;
    const target = /billing/i.test(repo) ? "acme/billing-batch" : REPO;
    setDom((d) => ({ ...d, analysis: "running" }));
    const labels = ["Reading repository layout", "Parsing modules and imports", "Reading API contract and routes", "Joining gateway logs and CI results", "Scoring confidence of each fact"];
    const id = push({ from: "agent", who: "Cartographer", text: `Analysing ${target}…`, steps: labels.map((l) => ({ label: l, done: false })) });
    if (target.includes("billing")) {
      later(() => { patchMsg(id, (m) => ({ ...m, text: `Could not analyse ${target}.`, tone: "error", steps: m.steps?.map((s, i) => ({ ...s, done: i < 1 })) }));
        setDom((d) => ({ ...d, analysis: "failed" }));
        push({ from: "system", who: "Policy", text: "Blocked: Cartographer has no read grant for acme/billing-batch (heritage, out of scope). Grant it in Governance, or ask the owner. Nothing was read.", tone: "blocked" }); }, 1200);
      return;
    }
    labels.forEach((_, i) => later(() => patchMsg(id, (m) => ({ ...m, steps: m.steps?.map((s, j) => ({ ...s, done: j <= i })) })), 500 * (i + 1)));
    later(() => {
      patchMsg(id, (m) => ({ ...m, text: `Analysed ${target}: 13 elements, 13 relationships. 9 facts observed, 2 inferred, 2 confirmed. 2 questions remain open.` }));
      setDom((d) => ({ ...d, analysis: "done", stage: d.stage === "empty" ? "analysed" : d.stage, cost: d.cost + 0.9 }));
      loom("I built the software map. Facts shown with a dashed edge are inferred, not observed. You can confirm them on the map.", [{ label: "Open software map", view: "map" }, { label: "Plan a small feature", send: "Plan a small feature" }]);
      view("map");
      setWs((w) => ({ ...w, rightTab: "context" }));
    }, 500 * (labels.length + 1));
  };

  const confirmUnknown = (uid: string) => {
    if (!guard("context.confirm")) return;
    const u = UNKNOWNS.find((x) => x.id === uid); if (!u) return;
    setDom((d) => ({ ...d, resolved: d.resolved.includes(uid) ? d.resolved : [...d.resolved, uid], plan: d.plan ? { ...d.plan, assumptions: d.plan.assumptions.map((a) => (a.factRef === uid ? { ...a, confirmed: true } : a)) } : d.plan }));
    push({ from: "system", who: "Map", text: `Confirmed by ${ROLES[all.current.prefs.role].label}: ${u.resolvesTo}`, tone: "ok" });
  };

  /* ---- factory: assessment, blueprint, provisioning, commissioning ---- */
  const devOpen = (): boolean => {
    const f = all.current.fac; const g = computeGates(f.results, f.acceptance, f.provVersion, f.drivers)[0];
    if (g.status === "open") return true;
    loom(g.status === "stale" ? "The factory configuration changed since it was accepted. Re-commission before starting work." : "This factory is not commissioned for development, so I will not plan or run agents yet. First unmet requirement: " + (g.unmet[0] ?? "acceptance decision").replace(/\.$/, "") + ".", [{ label: "Open commissioning", view: "f-commission" }], "blocked");
    return false;
  };
  const setDriver = (p: Partial<Drivers>) => setFac((f) => ({ ...f, drivers: { ...f.drivers, ...p } }));
  const runAssessment = () => {
    if (!guard("factory.assess")) return;
    setFac((f) => ({ ...f, assessedWith: f.drivers }));
    push({ from: "system", who: "Assessment", text: "Assessment report generated from the current inputs.", tone: "ok" });
    view("f-assess");
  };
  const chooseBlueprint = (altId: string) => {
    if (!guard("factory.plan")) return;
    const f = all.current.fac; if (!f.assessedWith) { loom("Run the assessment first. The blueprint is built from it.", [{ label: "Open discovery", view: "f-discover" }], "blocked"); return; }
    const alt = alternatives(f.assessedWith).find((a) => a.id === altId)!;
    const bp = buildBlueprint(alt, f.blueprints.length + 1, ROLES[all.current.prefs.role].label, clock());
    setFac((x) => ({ ...x, altId, blueprints: [...x.blueprints, bp] }));
    push({ from: "system", who: "Blueprint", text: `Factory Blueprint v${bp.version} created: ${alt.name}.`, tone: "ok" });
  };
  const wait = (ms: number) => new Promise<void>((r) => later(r, ms));
  const patchProv = (id: string, f: (p: ProvState) => ProvState) => setFac((x) => ({ ...x, prov: { ...x.prov, [id]: f(x.prov[id]) } }));
  const runItem = async (id: string): Promise<boolean> => {
    const def = PROV.find((p) => p.id === id)!;
    const unmet = def.deps.filter((d) => all.current.fac.prov[d].level !== "validated");
    if (unmet.length) { push({ from: "system", who: "Provisioning", text: `${def.label} needs ${unmet.map((u) => PROV.find((p) => p.id === u)!.label).join(", ")} validated first.`, tone: "blocked" }); return false; }
    setFac((x) => ({ ...x, busy: id })); patchProv(id, (p) => ({ ...p, error: undefined, recovery: undefined }));
    for (const step of ["provision", "connect", "validate"] as const) {
      await wait(450);
      const p = all.current.fac.prov[id]; const err = stepError(id, step, p.config, all.current.fac.drivers);
      if (err) { patchProv(id, (x) => ({ ...x, level: "failed", error: err.error, recovery: err.recovery, records: [...x.records, { at: clock(), step, ok: false, detail: err.error }] })); setFac((x) => ({ ...x, busy: null })); return false; }
      patchProv(id, (x) => ({ ...x, level: step === "provision" ? "provisioned" : step === "connect" ? "connected" : "validated", records: [...x.records, { at: clock(), step, ok: true, detail: `${step} ok on ${def.target}` }],
        limitation: step === "validate" && id === "repos" && x.config.scope !== "all three" && all.current.fac.drivers.heritage ? "billing-batch is not covered by this factory (no read grant)." : x.limitation }));
    }
    setFac((x) => ({ ...x, busy: null })); return true;
  };
  const provision = async (id: string) => {
    if (!guard("factory.provision")) return;
    if (!all.current.fac.blueprints.length) { loom("Choose a blueprint first. Provisioning follows it.", [{ label: "Open blueprint", view: "f-blueprint" }], "blocked"); return; }
    if (id !== "all") { await runItem(id); return; }
    const layers = provLayers();
    for (const p of [...PROV].sort((a, b) => layers[a.id] - layers[b.id])) {
      if (all.current.fac.prov[p.id].level === "validated") continue;
      if (!(await runItem(p.id))) return;
    }
  };
  const setProvConfig = (id: string, key: string, v: string) => {
    if (!guard("factory.provision")) return;
    setFac((x) => ({ ...x, provVersion: x.provVersion + 1, prov: { ...x.prov, [id]: { ...x.prov[id], level: "configured", error: undefined, recovery: undefined, limitation: undefined, config: { ...x.prov[id].config, [key]: v } } } }));
  };
  const descope = async () => {
    if (!guard("factory.provision")) return;
    setFac((x) => ({ ...x, provVersion: x.provVersion + 1, prov: { ...x.prov, repos: { ...x.prov.repos, config: { ...x.prov.repos.config, scope: "customer-api and customer-web only" }, level: "configured", error: undefined, recovery: undefined } } }));
    push({ from: "system", who: "Provisioning", text: "billing-batch descoped. This is recorded as a limitation and will appear in the commissioning report." });
    await runItem("repos");
  };
  const runStage = async (n: number) => {
    if (!guard("factory.commission")) return;
    const f = all.current.fac;
    if (!f.blueprints.length) { loom("Choose a blueprint first.", [{ label: "Open blueprint", view: "f-blueprint" }], "blocked"); return; }
    if (n > 1 && !f.stageRun[n - 1]) { push({ from: "system", who: "Commissioning", text: `Run stage ${n - 1} first. Stages run in order.`, tone: "blocked" }); return; }
    setFac((x) => ({ ...x, running: n }));
    for (const c of CHECKS.filter((c) => c.stage === n)) {
      setFac((x) => ({ ...x, results: { ...x.results, [c.id]: { state: "running", evidence: [] } } }));
      await wait(260);
      const fx = all.current.fac;
      setFac((x) => ({ ...x, results: { ...x.results, [c.id]: evalCheck(c, { prov: fx.prov, d: fx.drivers, u1: all.current.dom.resolved.includes("u1"), kn: knCtx(all.current.kn) }) } }));
    }
    setFac((x) => ({ ...x, running: null, stageRun: { ...x.stageRun, [n]: true } }));
    await wait(80); // let state settle so the next stage sees this one as run
  };
  const runAllStages = async () => {
    if (!guard("factory.commission")) return;
    for (let n = 1; n <= 6; n++) await runStage(n);
  };
  const recommission = () => {
    if (!guard("factory.commission")) return;
    setFac((x) => ({ ...x, results: {}, stageRun: {} }));
    later(() => { void runAllStages(); }, 50);
  };
  const acceptFactory = () => {
    if (!guard("factory.accept")) return;
    const f = all.current.fac;
    if (![1, 2, 3, 4, 5, 6].every((n) => f.stageRun[n])) { push({ from: "system", who: "Commissioning", text: "Run all six stages before the acceptance decision.", tone: "blocked" }); return; }
    const envs = (["development", "staging", "production"] as GateEnv[]).filter((e) => unmetFor(e, f.results, f.drivers).length === 0);
    if (!envs.length) { push({ from: "system", who: "Commissioning", text: "Nothing can be accepted: the development gate still has unmet requirements.", tone: "blocked" }); return; }
    const acc: Acceptance = { at: clock(), by: ROLES[all.current.prefs.role].label, envs, provVersion: f.provVersion };
    setFac((x) => ({ ...x, acceptance: acc }));
    push({ from: "system", who: "Commissioning", text: `Factory accepted for: ${envs.join(", ")}. Production stays closed until its requirements are met. Approved autonomy is recorded.`, tone: "ok" });
  };

  /* ---- knowledge and continuity ---- */
  const trail = (action: string) => setKn((k) => ({ ...k, trail: [{ at: clock(), by: ROLES[all.current.prefs.role].label, action }, ...k.trail].slice(0, 60) }));
  const kev = (kind: string, text: string) => setKn((k) => ({ ...k, events: [{ at: clock(), kind, text }, ...k.events].slice(0, 60) }));
  const ingest = async () => {
    if (!guard("knowledge.ingest")) return;
    if (all.current.kn.ingested) { kev("sync", "Incremental sync: 0 of 3 repositories changed since the last revision. Nothing reprocessed."); push({ from: "system", who: "Knowledge", text: "Incremental sync: nothing changed since the last run, so nothing was reprocessed.", tone: "ok" }); return; }
    for (let i = 0; i < PIPELINE.length; i++) { setKn((k) => ({ ...k, running: i })); await wait(260); }
    const at = clock();
    setKn((k) => ({ ...k, running: null, ingested: true, sources: ingestedSources(at), docs: DOCS.map((d) => ({ ...d, comments: [] })), claims: CLAIMS, evidence: KEVIDENCE, records: [{ v: 1, rev: "1.7.0", at, by: "Ingestion", note: "Initial record. Claims are source-confirmed, inferred or unverified; none are approved by a person yet." }], cold: null,
      events: [{ at, kind: "ingest", text: "Ingested 9 documents from 3 sources. billing-batch inaccessible (no read grant): recorded as a gap, not as empty. 14 wiki pages withheld by permission." }, ...k.events] }));
    push({ from: "system", who: "Knowledge", text: "Ingestion finished. 9 documents, 18 claims. billing-batch could not be read and is marked inaccessible, not empty.", tone: "ok" });
    trail("Ingested sources");
  };
  const mapDoc = (id: string, f: (d: Doc) => Doc) => setKn((k) => ({ ...k, docs: k.docs.map((d) => (d.id === id ? f(d) : d)) }));
  const withAuthor = (d: Doc) => Array.from(new Set([...(d.authors ?? []), all.current.prefs.role]));
  const saveDraft = (id: string, body: string, note: string) => {
    if (!guard("knowledge.edit")) return;
    const d = all.current.kn.docs.find((x) => x.id === id); if (!d) return;
    if (d.restricted && !decide(all.current.prefs.role, "knowledge.restricted").allow) { push({ from: "system", who: "Policy", text: "That document is restricted for your role.", tone: "blocked" }); return; }
    const cur = d.versions[d.versions.length - 1];
    if (cur.body === body) { push({ from: "system", who: "Knowledge", text: "No change to save." }); return; }
    mapDoc(id, (x) => ({ ...x, state: "draft", authors: withAuthor(x), versions: [...x.versions, { v: cur.v + 1, at: clock(), by: ROLES[all.current.prefs.role].label, body, note: note || "Edited in Loom", rev: cur.rev }] }));
    trail(`Saved v${cur.v + 1} of “${d.title}” as draft`);
  };
  const recordUpdate = () => {
    const k = all.current.kn;
    if (k.records.some((r) => r.rev === "1.8.0")) return;
    const at = clock();
    setKn((x) => ({ ...x, rev: "1.8.0", records: [...x.records, { v: x.records.length + 1, rev: "1.8.0", at, by: ROLES[all.current.prefs.role].label, note: "Created after the API reference and pagination guide were reviewed and published. Version 1.7.0 is kept." }],
      evidence: [...x.evidence, { id: "ev6", claim: "b2n", source: "work item: Validate limit", loc: "contract + unit tests", method: "Independent verification gates", status: "passed", rev: "1.8.0", at, by: "System" }] }));
    kev("record", "Continuity record v2 created for revision 1.8.0. v1 for 1.7.0 is unchanged.");
    push({ from: "system", who: "Knowledge", text: "Continuity record v2 created for 1.8.0. The record for 1.7.0 is preserved.", tone: "ok" });
  };
  const docState = (id: string, st: KState) => {
    const d = all.current.kn.docs.find((x) => x.id === id); if (!d) return;
    const need = st === "under-review" ? "knowledge.edit" : "knowledge.review";
    if (!guard(need)) return;
    if (st === "published" && d.state !== "approved") { push({ from: "system", who: "Knowledge", text: "A document must be approved before it is published.", tone: "blocked" }); return; }
    if (st === "approved" && d.state !== "under-review") { push({ from: "system", who: "Knowledge", text: "Only a document under review can be approved.", tone: "blocked" }); return; }
    if (st === "approved" && d.authors?.includes(all.current.prefs.role)) { push({ from: "system", who: "Knowledge", text: "Segregation of duty: you wrote or submitted this version, so a different reviewer must approve it.", tone: "blocked" }); return; }
    mapDoc(id, (x) => ({ ...x, state: st, authors: st === "under-review" ? withAuthor(x) : st === "approved" ? [] : x.authors }));
    trail(`“${d.title}”: ${d.state} to ${st}`);
    if (st === "published") {
      if (id === "d-arch") setKn((k) => ({ ...k, claims: k.claims.map((c) => (c.id === "a2" ? { ...c, status: "human-confirmed" as const, statement: "Data lives in customers-db (Postgres 15). The earlier architecture text was corrected.", src: "d-arch v2 (approved)" } : c)) }));
      // Publishing the fix closes the gap it was written for; otherwise the cold-start test could never pass.
      const settle = (claim: string, statement: string) => setKn((k) => ({ ...k, claims: k.claims.map((c) => (c.id === claim ? { ...c, status: "human-confirmed" as const, statement, src: `${id} (published)` } : c)) }));
      if (id === "d-runbook") settle("op2", "A deployment and rollback runbook is published.");
      if (id === "d-guide" && d.versions[d.versions.length - 1].body === GUIDE_FIX) settle("b1c", "The pagination guide was corrected to a default of 50.");
      const docs = all.current.kn.docs;
      const pub = (x: string) => x === id || docs.find((q) => q.id === x)?.state === "published";
      if (all.current.dom.delivery === "approved" && pub("d-apiref") && pub("d-guide") && all.current.kn.docs.find((q) => q.id === "d-apiref")!.versions.length > 1) setTimeout(recordUpdate, 0);
    }
  };
  const generateDoc = (kind: "runbook" | "arch" | "change") => {
    if (!guard("knowledge.edit")) return;
    const at = clock(); const by = "Documentation agent (draft)";
    if (kind === "runbook") {
      if (all.current.kn.docs.some((d) => d.id === "d-runbook")) { push({ from: "system", who: "Knowledge", text: "A runbook draft already exists." }); return; }
      setKn((k) => ({ ...k, docs: [...k.docs, { id: "d-runbook", title: "Runbook: deploy and roll back customer-api", type: "Runbook", state: "draft", steward: "Customer platform team", sourceId: "s-git-api", restricted: false, reviewBy: "2027-06-01", origin: "ai-draft", authors: [all.current.prefs.role], asset: "customer-api", comments: [], versions: [{ v: 1, at, by, body: RUNBOOK_BODY, note: "Drafted from .github/workflows/deploy.yml. Rollback steps are inferred: check them.", rev: "1.7.0" }] }] }));
    } else if (kind === "arch") {
      mapDoc("d-arch", (d) => ({ ...d, state: "draft", origin: "ai-draft", authors: [all.current.prefs.role], versions: [...d.versions, { v: d.versions.length + 1, at, by, body: "# Architecture\n\nHandlers call the domain layer, which uses the repository.\nData lives in the `customers-db` database (Postgres 15).\n", note: "Drafted from the current schema and static analysis.", rev: "1.7.0" }] }));
    } else {
      mapDoc("d-apiref", (d) => ({ ...d, state: "draft", origin: "ai-draft", authors: [all.current.prefs.role], versions: [...d.versions, { v: d.versions.length + 1, at, by, body: APIREF_V2, note: "Drafted from the contract diff in work item “Validate limit”.", rev: "1.8.0" }] }));
      mapDoc("d-guide", (d) => ({ ...d, state: "draft", origin: "ai-draft", authors: [all.current.prefs.role], versions: [...d.versions, { v: d.versions.length + 1, at, by, body: GUIDE_FIX, note: "Drafted from the contract diff. Also corrects the default of 25 to 50.", rev: "1.8.0" }] }));
    }
    trail(`Generated draft: ${kind}`); kev("draft", `AI draft created (${kind}). It is not authoritative until a person approves and publishes it.`);
    push({ from: "agent", who: "Documentation agent", text: "I drafted it. It is a draft, not authoritative: a person has to review, approve and publish it.", links: [{ label: "Open documentation", view: "k-docs" }] });
  };
  const newDoc = (title: string, type: string, body: string): string | null => {
    if (!guard("knowledge.edit")) return null;
    const tp = all.current.lc.tpls.find((x) => x.name === type);
    if (tp && tp.status !== "approved") { const text = `“${type}” is a draft template. A different reviewer must approve it before documents can be created from it.`; setLcNote({ text, tone: "blocked", n: Date.now() }); push({ from: "system", who: "Knowledge", text, tone: "blocked" }); return null; }
    const n = all.current.kn.docs.filter((d) => d.id.startsWith("d-new-")).length + 1; const id = `d-new-${n}`; const at = clock(); const by = ROLES[all.current.prefs.role].label;
    setKn((k) => ({ ...k, docs: [...k.docs, { id, title, type, state: "draft", steward: "Customer platform team", sourceId: "s-loom", restricted: false, reviewBy: "2027-06-01", origin: "loom", authors: [all.current.prefs.role], asset: "customer-api", versions: [{ v: 1, at, by, body, note: "Created from a template", rev: k.rev }] }] }));
    trail(`Created ${type} from a template: ${title}`); kev("draft", `New ${type} draft from a template: ${title}.`);
    return id;
  };
  const resolveConflict = () => {
    if (!guard("knowledge.review")) return;
    const g = all.current.kn.docs.find((d) => d.id === "d-guide"); if (!g) return;
    const cur = g.versions[g.versions.length - 1];
    mapDoc("d-guide", (d) => ({ ...d, state: "under-review", authors: [all.current.prefs.role], versions: [...d.versions, { v: cur.v + 1, at: clock(), by: ROLES[all.current.prefs.role].label, body: GUIDE_FIX, note: "Conflict resolved: contract and pact say 50, guide said 25.", rev: "1.7.0" }] }));
    trail("Proposed a fix for the pagination guide conflict"); kev("conflict", "A person proposed the fix. It takes effect when a different reviewer approves and publishes it.");
  };
  const confirmClaim = (id: string) => {
    if (!guard("knowledge.review")) return;
    const c = all.current.kn.claims.find((x) => x.id === id); if (!c || ACCEPTED.includes(c.status)) return;
    const at = clock(); const who = ROLES[all.current.prefs.role].label;
    setKn((k) => ({ ...k, claims: k.claims.map((x) => (x.id === id ? { ...x, status: "human-confirmed" as const } : x)), evidence: [...k.evidence, { id: "ev-" + id, claim: id, source: "Human confirmation", loc: "Passport", method: "Human confirmation", status: "approved", rev: all.current.kn.rev, at, by: who }] }));
    trail(`Confirmed claim ${id}`);
  };
  const validateKnowledge = async () => {
    if (!guard("knowledge.review")) return;
    const k = all.current.kn; if (!k.ingested) { push({ from: "system", who: "Knowledge", text: "Ingest sources first.", tone: "blocked" }); return; }
    await wait(500);
    const out = [
      { claim: "inv1", outcome: "Pact contains a cursor interaction at 1.7.0: independently verified." },
      { claim: "dep2", outcome: "Not verifiable: billing-batch source is inaccessible. Stays inferred." },
      { claim: "a2", outcome: "Schema dump has no `customers-v1`. Document is confirmed stale." },
      { claim: "b1c", outcome: "Guide says 25; contract and pact say 50. Conflict confirmed." },
    ];
    setKn((x) => ({ ...x, validated: out, claims: x.claims.map((c) => (c.id === "inv1" && x.sources.find((s) => s.id === "s-git-api")?.status === "synced" ? { ...c, status: "independently-verified" as const, src: "pact: cursor interaction" } : c)) }));
    kev("validate", "Validation ran: 1 claim upgraded, 3 findings. Nothing was upgraded without a source check.");
    trail("Ran knowledge validation");
  };
  const setRev = (r: Rev) => setKn((k) => ({ ...k, rev: r }));
  const buildContext = (agent: string) => {
    const k = all.current.kn; const rs = decide(all.current.prefs.role, "knowledge.restricted").allow;
    const pkg = buildPackage(agent, agent === "builder" ? false : rs, k.docs, k.claims, k.rev, k.packages.length + 1, clock(), k.sources);
    setKn((x) => ({ ...x, packages: [...x.packages, pkg] }));
    trail(`Built context package ${pkg.id} for ${agent}`);
  };
  const runColdStart = async () => {
    if (!guard("knowledge.review")) return;
    const k = all.current.kn; if (!k.ingested) { push({ from: "system", who: "Knowledge", text: "Nothing to test: ingest sources first.", tone: "blocked" }); return; }
    await wait(700);
    setKn((x) => ({ ...x, cold: coldStart(x.docs, x.claims, x.rev, decide(all.current.prefs.role, "knowledge.restricted").allow) }));
    kev("cold-start", "Cold-start test run with no conversation history. Only the passport, record, packages and evidence were available.");
  };
  const comment = (id: string, text: string) => {
    if (!text.trim() || !guard("knowledge.edit")) return;
    mapDoc(id, (d) => ({ ...d, comments: [...(d.comments ?? []), { by: ROLES[all.current.prefs.role].label, at: clock(), text: text.trim() }] }));
  };

  /* ---- planning ---- */
  const createPlan = () => {
    if (!guard("plan.create")) return;
    if (!devOpen()) return;
    if (all.current.dom.analysis !== "done") { loom("I need to understand the repository before I can plan against it.", [{ label: "Understand this repository", send: "Understand this repository" }], "blocked"); return; }
    if (all.current.dom.plan) { view("plan"); return; }
    const p = clone(PLAN); p.assumptions = p.assumptions.map((a) => ({ ...a, confirmed: a.factRef ? all.current.dom.resolved.includes(a.factRef) : false }));
    setDom((d) => ({ ...d, plan: p, planStatus: "draft", stage: "plan-draft", cost: d.cost + 0.6 }));
    loom("Here is a plan for a small, low-risk change. Read it, edit anything you disagree with, then approve. Nothing runs until you do.", [{ label: "Open plan", view: "plan" }]);
    view("plan");
  };
  const editPlan = (f: (p: Plan) => Plan) => {
    const d = all.current.dom;
    if (!d.plan || d.planStatus !== "draft") return;
    if (!guard("plan.create")) return;
    setDom((x) => ({ ...x, plan: x.plan ? f(x.plan) : x.plan }));
  };
  const approvePlan = () => {
    const d = all.current.dom;
    if (!d.plan || d.planStatus !== "draft") return;
    if (!guard("plan.approve")) return;
    if (!d.plan.problem.trim()) { loom("Write the problem statement before approving the plan.", [{ label: "Open plan", view: "plan" }], "blocked"); return; }
    setDom((x) => ({ ...x, planStatus: "approved", stage: "plan-approved" }));
    push({ from: "system", who: "Plan", text: `Plan approved by ${ROLES[all.current.prefs.role].label}. Cost ceiling ${d.plan.estimate.ceiling} units.`, tone: "ok" });
    if (decide(all.current.prefs.role, "execute").allow) startExecution(true);
    else loom("The plan is approved. Someone with permission to execute must start the agents.", undefined, "blocked");
  };

  /* ---- execution ---- */
  const startExecution = (skipGuard = false) => {
    const d = all.current.dom;
    if (!devOpen()) return; if (!d.plan || (!skipGuard && d.planStatus !== "approved")) { loom("Approve the plan first.", [{ label: "Open plan", view: "plan" }], "blocked"); return; }
    if (!skipGuard && !guard("execute")) return;
    const tasks: RuntimeState["tasks"] = {}; d.plan.tasks.forEach((t) => { tasks[t.id] = { state: "queued", agent: t.agent }; });
    if (all.current.kn.ingested) buildContext("builder");
    setRt({ ...initialRuntime(), status: "running", tasks, timeline: [{ id: ++ids.current.ev, at: clock(), agent: "loom", kind: "coordination", text: "Plan received. Using two agents only: Builder for T1–T3, Verifier for T4. Cartographer is idle." }] });
    setDom((x) => ({ ...x, stage: "executing" }));
    loom("Agents have started. Watch the timeline: claims from agents and checks by the system are shown separately.", [{ label: "Open execution", view: "execution" }]);
    view("execution");
  };

  useEffect(() => {
    if (rt.status !== "running") return;
    const id = setInterval(() => {
      const r = all.current.rt; if (r.status !== "running") return;
      const s = SCRIPT[r.step]; if (!s) return;
      ev({ agent: s.agent, kind: s.kind, text: s.text, task: s.task, evidence: s.evidenceLink });
      if (s.task && s.taskState) setRt((x) => ({ ...x, tasks: { ...x.tasks, [s.task!]: { ...x.tasks[s.task!], state: s.taskState! } } }));
      if (s.evidence) setEvidence(s.evidence.id, s.evidence.state, s.evidence.log ? s.evidence.log : undefined);
      setDom((d) => ({ ...d, cost: Math.round((d.cost + s.cost) * 10) / 10 }));
      if (s.gate) {
        setRt((x) => ({ ...x, step: x.step + 1, status: "blocked", blockedReason: "Waiting for your approval to change contracts/openapi.yaml.", pending: { id: "ap1", agent: "builder", action: "Modify contracts/openapi.yaml", why: "Document limit bounds (1–100) and the 422 response.", risk: "Public contract. Consumers: customer-web (observed), billing-batch (inferred)." } }));
        return;
      }
      if (s.done) { setRt((x) => ({ ...x, step: x.step + 1, status: "done" })); setDom((d) => ({ ...d, stage: "executed" })); loom("Execution finished. Inspect the changes, then run verification.", [{ label: "Inspect code changes", view: "code" }]); return; }
      setRt((x) => ({ ...x, step: x.step + 1 }));
    }, 1000);
    return () => clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rt.status]);

  const runtime = (op: "pause" | "resume" | "cancel" | "reset") => {
    if (!guard("agent.control")) return;
    if (op === "pause") { setRt((r) => (r.status === "running" ? { ...r, status: "paused" } : r)); ev({ agent: "human", kind: "human", text: "You paused execution." }); }
    if (op === "resume") { setRt((r) => (r.status === "paused" ? { ...r, status: "running" } : r)); ev({ agent: "human", kind: "human", text: "You resumed execution." }); }
    if (op === "cancel") {
      setRt((r) => ({ ...r, status: "cancelled", pending: null, tasks: Object.fromEntries(Object.entries(r.tasks).map(([k, v]) => [k, v.state === "verified" ? v : { ...v, state: "cancelled" as TaskState }])) }));
      ev({ agent: "human", kind: "human", text: "You cancelled execution. Work already verified is kept; the rest is stopped." });
    }
    if (op === "reset") {
      setRt(initialRuntime());
      setDom((d) => ({ ...d, stage: "plan-approved", evidence: clone(EVIDENCE), reviewed: [], delivery: "none", learned: false }));
      loom("Reset. The approved plan is unchanged. Start execution when ready.", [{ label: "Open plan", view: "plan" }]);
    }
  };
  const decideApproval = (ok: boolean) => {
    const p = all.current.rt.pending; if (!p || !guard("agent.control")) return;
    if (ok) { ev({ agent: "human", kind: "human", text: `You approved: ${p.action}.` }); setRt((r) => ({ ...r, pending: null, status: "running", blockedReason: null, rejected: false })); }
    else { ev({ agent: "human", kind: "human", text: `You rejected: ${p.action}.` }); setRt((r) => ({ ...r, pending: null, status: "blocked", rejected: true, blockedReason: "You rejected the contract change. Add context to re-propose, or reset the work item." })); }
  };
  const provideContext = (text: string) => {
    const t = text.trim(); if (!t || !guard("agent.control")) return;
    ev({ agent: "human", kind: "human", text: `Context from you: “${t}”` });
    if (all.current.rt.rejected) {
      ev({ agent: "builder", kind: "approval", text: "Understood. Narrower proposal: change only the description text of `limit`, no schema change." });
      setRt((r) => ({ ...r, rejected: false, blockedReason: "Waiting for your approval of the narrower contract change.", pending: { id: "ap2", agent: "builder", action: "Edit description of `limit` in contracts/openapi.yaml (no schema change)", why: t, risk: "Documentation only." } }));
    }
  };
  const reassign = (task: string, agent: string) => {
    if (!guard("agent.control")) return;
    const cur = all.current.rt.tasks[task]; if (!cur || cur.state === "verified" || cur.state === "running") return;
    setRt((r) => ({ ...r, tasks: { ...r.tasks, [task]: { ...r.tasks[task], agent } } }));
    setDom((d) => ({ ...d, plan: d.plan ? { ...d.plan, tasks: d.plan.tasks.map((t) => (t.id === task ? { ...t, agent } : t)) } : d.plan }));
    ev({ agent: "human", kind: "human", text: `You reassigned ${task} to ${AGENTS.find((a) => a.id === agent)?.name}.`, task });
  };

  /* ---- review and verification ---- */
  const recomputeDelivery = (d: DomainState): DomainState => {
    const ok = d.evidence.filter((e) => e.required).every((e) => e.state === "passed" || e.state === "approved");
    return { ...d, delivery: d.delivery === "approved" ? "approved" : ok && d.stage === "verified" ? "ready" : "none" };
  };
  const reviewFile = (path: string) => {
    if (!guard("code.review")) return;
    setDom((d) => {
      const reviewed = d.reviewed.includes(path) ? d.reviewed : [...d.reviewed, path];
      const full = reviewed.length >= 3;
      const evidence = d.evidence.map((e) => e.id === "e-human" ? { ...e, state: (full && (d.stage === "verifying" || d.stage === "verified") && e.state !== "running" ? "approved" : e.state) as EvState, log: [`${reviewed.length} of 3 changed files reviewed by ${ROLES[all.current.prefs.role].label}.`, ...(full ? [`All files reviewed at ${clock()}.`] : [])] } : e);
      return recomputeDelivery({ ...d, reviewed, evidence });
    });
  };
  const runVerification = () => {
    const d = all.current.dom;
    if (!["executed", "verified"].includes(d.stage)) { loom("There is nothing to verify yet. Execution must finish first.", [{ label: "Open execution", view: "execution" }], "blocked"); return; }
    if (!guard("verify.run")) return;
    setRt((r) => ({ ...r, tasks: { ...r.tasks, T4: { ...r.tasks.T4, state: "running" } } }));
    ev({ agent: "verifier", kind: "activity", text: "Starting independent gates. I will report what the gates measure, not what Builder said.", task: "T4" });
    setDom((x) => ({ ...x, stage: "verifying", delivery: "none" }));
    view("verify");
    const order = all.current.dom.evidence.filter((e) => e.id !== "e-deploy");
    order.forEach((e, i) => {
      later(() => setEvidence(e.id, "running"), 800 * i + 100);
      later(() => {
        if (e.id === "e-human") {
          const full = all.current.dom.reviewed.length >= 3;
          setEvidence(e.id, full ? "approved" : "needs-review", [`${all.current.dom.reviewed.length} of 3 changed files reviewed.`, full ? "All files reviewed." : "Open each changed file in the Code view to complete the review."]);
        } else if (e.id === "e-sec" && all.current.fac.prov.security.config.scanner !== "enabled") {
          setEvidence(e.id, "blocked", ["Not run: the independent security scanner is not enabled.", "Enable it in Factory > Setup > Security controls, then run the gates again."]);
        } else setEvidence(e.id, "passed", EVIDENCE.find((x) => x.id === e.id)?.log);
      }, 800 * i + 700);
    });
    later(() => {
      setDom((x) => recomputeDelivery({ ...x, stage: "verified", cost: Math.round((x.cost + 1.2) * 10) / 10 }));
      setRt((r) => ({ ...r, tasks: { ...r.tasks, T4: { ...r.tasks.T4, state: "verified" } } }));
      ev({ agent: "system", kind: "verified", text: "Gates finished. The results are in the Verification view.", task: "T4" });
      const ready = all.current.dom.delivery === "ready";
      if (all.current.dom.evidence.some((e) => e.id === "e-sec" && e.state === "blocked")) { loom("Verification is not complete. The security scan did not run because the independent security scanner is not enabled. Enable it in Security controls, then run the gates again.", [{ label: "Open setup", view: "f-setup" }], "blocked"); return; }
      loom(ready ? "Verification passed. A delivery package is ready for your approval." : "Verification ran. One item still needs a human: review every changed file in the Code view.", [{ label: ready ? "Open delivery" : "Open code", view: ready ? "delivery" : "code" }], ready ? "ok" : "blocked");
    }, 800 * order.length + 900);
  };

  /* ---- delivery and learning ---- */
  const approveDelivery = () => {
    if (all.current.dom.delivery !== "ready") return;
    if (!guard("delivery.approve")) return;
    const who = ROLES[all.current.prefs.role].label;
    setDom((d) => ({ ...d, delivery: "approved", stage: "delivered", learned: true, decisions: [
      ...d.decisions,
      { id: "d1", title: "Reject `limit` outside 1–100 with 422; keep default 50", why: "Protects the database from large page sizes while keeping customer-web unchanged.", by: who, at: clock(), recorded: true },
      { id: "d2", title: "Public contract change approved for GET /customers", why: "Bounds are documented in OpenAPI; consumers verified by pact.", by: who, at: clock(), recorded: true },
    ] }));
    loom("Delivery approved. I recorded 2 decisions and updated 3 map facts as verified. In Loom today a human still merges the pull request.", [{ label: "See what I learned", view: "map" }], "ok");
    setWs((w) => ({ ...w, rightTab: "decisions" }));
    if (all.current.kn.ingested) push({ from: "system", who: "Knowledge", text: "This change affects documentation: the API reference and the pagination guide. I can draft the updates. A person must review them before the continuity record moves to 1.8.0.", links: [{ label: "Open documentation", view: "k-docs" }], tone: "blocked" });
  };
  const remember = (title: string, why: string) => {
    if (!title.trim() || !guard("remember")) return;
    setDom((d) => ({ ...d, decisions: [...d.decisions, { id: `d${d.decisions.length + 1}`, title: title.trim(), why: why.trim() || "Recorded from the interaction bar.", by: ROLES[all.current.prefs.role].label, at: clock(), recorded: true }] }));
    push({ from: "system", who: "Memory", text: `Recorded decision: ${title.trim()}`, tone: "ok" });
  };

  /* ---- extensions ---- */
  const toggleExtension = (id: string) => {
    if (!guard("extension.manage")) return;
    const m = EXTENSIONS.find((e) => e.id === id); if (!m) return;
    if (!m.orgApproved) { push({ from: "system", who: "Policy", text: `${m.name} is not on the organisation allow-list. It cannot be enabled until the organisation approves it.`, tone: "blocked" }); return; }
    setDom((d) => ({ ...d, ext: d.ext.includes(id) ? d.ext.filter((x) => x !== id) : [...d.ext, id] }));
  };

  /* ---- chat router (scripted; no model is called) ---- */
  const send = (text: string, capability = "auto") => {
    const t = text.trim(); if (!t) return;
    setPolicyFeedback(null);
    const w = all.current.ws;
    push({ from: "user", who: "You", text: w.attachments.length ? `${t}\n[attached: ${w.attachments.map((a) => a.name).join(", ")}]` : t });
    setWs((x) => ({ ...x, input: "", attachments: [] }));
    const lower = t.toLowerCase();
    const d = all.current.dom;
    if (capability === "analyse" && !/^[/@]/.test(lower)) { understand(lower); return; }
    if (capability === "plan" && !/^[/@]/.test(lower)) { createPlan(); return; }
    if (capability === "verify" && !/^[/@]/.test(lower)) { runVerification(); return; }
    const mention = lower.match(/^@(loom|builder|verifier|cartographer|agents)\b/);
    if (mention) { agentChat(mention[1], t.replace(/^@\w+\s*/, "")); return; }
    if (w.talkTo !== "loom" && !/^\//.test(lower)) { agentChat(w.talkTo, t); return; }
    if (lower.startsWith("/remember")) { remember(t.replace(/^\/remember\s*/i, ""), ""); return; }
    const cmd = EXTENSIONS.flatMap((e) => (d.ext.includes(e.id) ? e.contributes.commands ?? [] : [])).find((c) => lower.startsWith("/" + c.id.split("-")[0]));
    if (cmd) { loom(`Extension command “${cmd.label.split(":")[0]}” ran in mock mode. No real ${cmd.id} call was made.`); return; }
    const lcGo: [RegExp, string, string][] = [
      [/(requirement|user stor|acceptance criteria|traceab)/, "l-req", "Opening requirements. Each keeps its source and traces to design, work, tests and release."],
      [/(estimate|estimation|how long|how much will)/, "l-est", "Opening estimation. Ranges, assumptions and the autonomy cap are shown, not a single promise."],
      [/(architecture|adr\b|design decision|alternatives)/, "l-arch", "Opening architecture decisions."],
      [/(release|deploy|rollback|canary|promote)/, "l-release", "Opening release. Production needs an explicit approval from an authorised person."],
      [/(incident|outage|on.?call|root cause|production issue)/, "l-ops", "Opening operations. Agents investigate; high-impact actions need approval."],
      [/(tech(nical)? debt|moderni[sz]|evolve|evolution|outdated|vulnerab)/, "l-evolve", "Opening evolution findings, ranked by value for effort."],
      [/(ux|design system|accessib|wcag)/, "l-ux", "Opening UX design. Accessibility is audited against an approved design."],
      [/(factory registry|all factories|which factories)/, "f-registry", "Opening the factory registry."],
      [/(estate|baseline|heritage|greenfield|brownfield|business rules|lineage)/, "l-estate", "Opening the software estate and its baselines."],
      [/(economics|cost per|productivity)/, "economics", "Opening economics."],
      [/(governance|autonomy|policy|permission)/, "g-policy", "Opening governance. The policy service decides; the screen shows its decisions."],
      [/(factory operations|agent health|capacity|failure drill)/, "f-ops", "Opening factory operations."],
    ];
    const hit = lcGo.find(([re]) => re.test(lower));
    if (hit && !/(create a plan|make a plan)/.test(lower)) { view(hit[1]); loom(hit[2]); return; }
    if (/(set ?up|commission|provision|blueprint|assessment|discover(y)? the (factory|organi))/.test(lower)) { view(/commission/.test(lower) ? "f-commission" : /provision|set ?up/.test(lower) ? "f-setup" : /blueprint/.test(lower) ? "f-blueprint" : "f-overview"); loom("Opening the factory workspace. Readiness is shown as gates with named requirements."); return; }
    if (/(passport|continuity|documentation|document|knowledge|runbook|cold.?start|knowledge graph|timeline|template)/.test(lower)) { view(/passport|continuity/.test(lower) ? "k-passport" : /cold|health/.test(lower) ? "k-health" : /search/.test(lower) ? "k-search" : /runbook|document|template/.test(lower) ? "k-docs" : /graph|relationship/.test(lower) ? "k-graph" : /timeline/.test(lower) ? "k-timeline" : /source|connect|ingest/.test(lower) ? "k-sources" : "k-explorer"); loom("Opening knowledge. Every claim shows its source and whether it is verified, inferred or in conflict."); return; }
    if (/(understand|analy[sz]e|repository|\brepo\b)/.test(lower)) { understand(lower); return; }
    if (/(impact|what happens|break)/.test(lower)) {
      if (d.analysis !== "done") { loom("I need the map first.", [{ label: "Understand this repository", send: "Understand this repository" }], "blocked"); return; }
      view("map");
      setWs((x) => ({ ...x, node: "list", impact: "list", rightTab: "risks" }));
      loom("If GET /customers changes, 6 elements are affected. One is an inferred consumer with an unknown owner: that is the main unknown.", [{ label: "Open software map", view: "map" }]); return;
    }
    if (/approve.*plan/.test(lower)) { approvePlan(); return; }
    if (/(plan|feature)/.test(lower)) { createPlan(); return; }
    if (/(execute|start|go ahead|run the agents)/.test(lower)) { startExecution(); return; }
    if (/(verify|verification|test|check|gates)/.test(lower)) { runVerification(); return; }
    if (/(deliver|package|release|pull request|\bpr\b)/.test(lower)) { view("delivery"); loom(d.delivery === "none" ? "No delivery package yet. It appears once verification has passed." : "Here is the delivery package.", undefined, d.delivery === "none" ? "blocked" : undefined); return; }
    if (/(cost|spend|budget|price)/.test(lower)) { view("economics"); return; }
    if (/(extension|plugin)/.test(lower)) { view("extensions"); return; }
    if (/(status|where are we|progress)/.test(lower)) { loom(`Stage: ${d.stage}. Spent ${d.cost.toFixed(1)} of ${d.plan?.estimate.ceiling ?? 9} units (estimate). ${rtSummary()}`); return; }
    loom("I can understand a repository, plan a change, run and verify it, or explain cost. Try one of these. (This preview uses scripted replies, not a language model.)", [{ label: "Understand this repository", send: "Understand this repository" }, { label: "Plan a small feature", send: "Plan a small feature" }, { label: "What happens if I change GET /customers?", send: "What happens if I change GET /customers?" }]);
  };
  const rtSummary = () => { const r = all.current.rt; return r.status === "idle" ? "No agents are running." : `Agents: ${r.status}.`; };
  const agentChat = (id: string, text: string) => {
    if (!guard("ask")) return;
    const names = id === "agents" ? "Builder and Verifier" : AGENTS.find((a) => a.id === id)?.name ?? "Loom";
    const r = all.current.rt; const running = r.status === "running";
    if (id === "agents") { push({ from: "agent", who: "Builder", text: "Heard. I will keep my changes inside the approved plan." }); push({ from: "agent", who: "Verifier", text: "Heard. My checks are independent of what Builder claims." }); }
    else if (id === "loom") loom("I will coordinate that. If it changes scope, I will ask you to edit the plan.");
    else push({ from: "agent", who: names, text: running ? "Noted. I will use that on my current task and record it in the timeline." : "I am not running a task right now. I will keep that note for the next one." });
    if (id !== "loom" && running) ev({ agent: "human", kind: "human", text: `You told ${names}: “${text}”` });
  };

  /* ---- lifecycle slice: policy check first, then a pure rule ---- */
  const buildLcCtx = (a: typeof all.current, rows: AutoRow[]): LcCtx => {
    const docOk = (id: string) => { const d = a.kn.docs.find((x) => x.id === id); return !!d && d.state === "published" && d.versions[d.versions.length - 1].rev === "1.8.0"; };
    const evs = a.dom.evidence.filter((e) => e.required);
    return {
      docTypes: a.kn.docs.map((d) => d.type), docStates: Object.fromEntries(a.kn.docs.map((d) => [d.id, d.state])), at: clock(), by: ROLES[a.prefs.role].label, role: a.prefs.role, ev: (id) => ["passed", "approved"].includes(a.dom.evidence.find((e) => e.id === id)?.state ?? ""),
      evAll: evs.length > 0 && evs.every((e) => ["passed", "approved"].includes(e.state)), delivered: a.dom.delivery === "approved", planTasks: a.dom.plan?.tasks.length ?? 0,
      devOpen: computeGates(a.fac.results, a.fac.acceptance, a.fac.provVersion, a.fac.drivers)[0].status === "open", fallback: a.fac.prov.gateway.config.fallback === "secondary model",
      docsPublished: docOk("d-apiref") && docOk("d-guide"), runbookPublished: a.kn.docs.find((x) => x.id === "d-runbook")?.state === "published", knowledgeIngested: a.kn.ingested,
      gates: Object.fromEntries(computeGates(a.fac.results, a.fac.acceptance, a.fac.provVersion, a.fac.drivers).map((g) => [g.env, g.status === "open" ? null : g.unmet[0] ?? "not accepted by a person yet"])) as LcCtx["gates"],
      repoGranted: a.fac.prov.repos.config.scope === "all three" && a.fac.prov.repos.level === "validated", approved: rows,
    };
  };
  const lcDo = (op: string, payload: Record<string, unknown> = {}) => {
    const need = NEED[op + (payload.env ? "." + String(payload.env) : "")] ?? NEED[op];
    if (need && !guard(need, false)) { const v = decide(all.current.prefs.role, need); setLcNote({ text: v.reason, tone: "blocked", n: Date.now() }); push({ from: "system", who: "Policy", text: v.reason, tone: "blocked" }); return; }
    const a = all.current; const rows = autonomy(a.fac.results, computeGates(a.fac.results, a.fac.acceptance, a.fac.provVersion, a.fac.drivers), a.fac.drivers);
    const linkedPayload = op === "ops.req" && journey?.stage === "accepted" ? { ...payload, changeRef: `Accepted change #${journey.id}: ${journey.title}` } : payload;
    const out = lcReduce(a.lc, op, linkedPayload, buildLcCtx(a, rows));
    all.current = { ...a, lc: out.s }; setLc(out.s);
    if (op === "ops.req" && journey?.stage === "accepted") {
      const req = out.s.reqs.find((r) => r.origin === "incident" && r.source.includes(String(payload.id)));
      if (req) loomActions.appendFollowup(journey.id, { id: String(payload.id), kind: "incident", title: req.text, source: req.source, criteria: req.accept });
    }
    if (op === "evo.promote" && journey?.stage === "accepted") {
      const req = out.s.reqs.find((r) => r.origin === "evolution" && r.source.includes(String(payload.id)));
      if (req) loomActions.appendFollowup(journey.id, { id: String(payload.id), kind: "evolution", title: req.text, source: req.source, criteria: req.accept });
    }
    if (out.notice) { setLcNote({ ...out.notice, n: Date.now() }); push({ from: "system", who: "Lifecycle", text: out.notice.text, tone: out.notice.tone === "blocked" ? "blocked" : undefined }); }
    if (out.haltAgents) setRt((r) => ({ ...r, status: r.status === "running" ? "blocked" : r.status }));
    if (out.staleFactory) setFac((f) => ({ ...f, provVersion: f.provVersion + 1 }));
    if (out.kev) kev("lifecycle", out.kev);
  };

  /* ---- switching the active factory: each factory keeps its own state ---- */
  const snaps = useRef<Record<string, { fac: FactoryState; kn: KnState; dom: DomainState; rt: RuntimeState; lc: Lc }>>({});
  const switchFactory = (id: string) => {
    if (!guard("factory.switch", false)) { const v = decide(all.current.prefs.role, "factory.switch"); setLcNote({ text: v.reason, tone: "blocked", n: Date.now() }); push({ from: "system", who: "Policy", text: v.reason, tone: "blocked" }); return; }
    const a = all.current; const why = switchVerdict(a.lc.factories, a.lc.active, id, { status: a.rt.status, pending: !!a.rt.pending });
    if (why) { setLcNote({ text: why, tone: "blocked", n: Date.now() }); push({ from: "system", who: "Factory", text: why, tone: "blocked" }); return; }
    const g0 = computeGates(a.fac.results, a.fac.acceptance, a.fac.provVersion, a.fac.drivers)[0].status;
    const leaving: Factory["state"] = g0 === "open" ? "Pilot batch" : a.lc.active === "fac-cp" || a.fac.assessedWith || Object.keys(a.fac.results).length ? "Commissioning" : "Designed";
    const factories = a.lc.factories.map((f) => (f.id === a.lc.active ? { ...f, state: leaving } : f));
    snaps.current[a.lc.active] = { fac: a.fac, kn: a.kn, dom: a.dom, rt: a.rt, lc: { ...a.lc, factories } };
    const t = snaps.current[id]; const target = a.lc.factories.find((f) => f.id === id)!;
    const nextLc: Lc = { ...(t ? t.lc : initialLc()), factories, active: id };
    const nextFac = t ? t.fac : initialFactory(); const nextKn = t ? t.kn : initialKn(); const nextDom = t ? t.dom : initialDomain(); const nextRt = t ? t.rt : initialRuntime();
    all.current = { ...a, lc: nextLc, fac: nextFac, kn: nextKn, dom: nextDom, rt: nextRt };
    setLc(nextLc); setFac(nextFac); setKn(nextKn); setDom(nextDom); setRt(nextRt);
    view("c-plane", "factory");
    setWs((w) => ({ ...w, node: null, impact: null, evidenceId: null }));
    const text = `Switched to ${target.name}. ${t ? "Its own state was restored." : "It starts with no discovery, knowledge or commissioning of its own, and its setup uses the same example content."} ${snaps.current[a.lc.active].lc.factories.find((f) => f.id === a.lc.active)!.name} keeps its state.`;
    setLcNote({ text, tone: "ok", n: Date.now(), keep: true });
    setDom((d) => ({ ...d, messages: [...d.messages, { id: ++ids.current.msg, from: "system", who: "Factory", text }] }));
  };

  /* ---- workspace and preferences ---- */
  const setRole = (role: RoleId) => {
    setPolicyFeedback(null);
    setPrefs((p) => ({ ...p, role, individual: EMPTY_LAYOUT, notice: null })); setLcNote(null);
    setWs((w) => { const tabs = ROLES[role].template.rightTabs ?? []; return { ...w, rightTab: tabs.includes(w.rightTab) ? w.rightTab : tabs[0] ?? "context" }; });
    push({ from: "system", who: "Workspace", text: `Role is now ${ROLES[role].label}. The “${ROLES[role].template.name}” layout was applied. You stay on this screen. Permissions changed; the work item did not.` });
  };
  const setIndividual = (f: (l: LayoutDef) => LayoutDef) => {
    setPrefs((p) => { const next = f(p.individual); const r = resolveLayout([ORG_LAYOUT, FACTORY_LAYOUT, ROLES[p.role].template, next]); return { ...p, individual: next, notice: r.clamped.length ? r.clamped[0] : null }; });
  };

  const act: Wb["act"] = {
    setView: view, setScope: (sc) => view(sc === "factory" ? "f-overview" : sc === "knowledge" ? "k-explorer" : "conversation"), selectNode: (id) => setWs((w) => ({ ...w, node: id, rightTab: id ? "context" : w.rightTab })), setImpact: (id) => setWs((w) => ({ ...w, impact: id, rightTab: id ? "risks" : w.rightTab })),
    setRightTab: (t) => setWs((w) => ({ ...w, rightTab: t })), drawer: (which, open) => setWs((w) => (which === "nav" ? { ...w, navDrawer: open } : { ...w, ctxDrawer: open })),
    openEvidence: (id) => setWs((w) => ({ ...w, evidenceId: id })), setInput: (s) => setWs((w) => ({ ...w, input: s })), setTalkTo: (id) => setWs((w) => ({ ...w, talkTo: id })),
    attach: (name, kind) => setWs((w) => ({ ...w, attachments: [...w.attachments, { name, kind }] })), removeAttachment: (i) => setWs((w) => ({ ...w, attachments: w.attachments.filter((_, j) => j !== i) })),
    send, confirmUnknown, editPlan, approvePlan, startExecution: () => startExecution(), runtime, decideApproval, provideContext, reassign, reviewFile, runVerification, approveDelivery, remember,
    toggleExtension, setRole, setIndividual, resetLayout: () => setPrefs((p) => ({ ...p, individual: EMPTY_LAYOUT, notice: null })),
    setWidths: (l, r) => setPrefs((p) => ({ ...p, leftW: l ?? p.leftW, rightW: r ?? p.rightW })), setTheme: (theme) => setPrefs((p) => ({ ...p, theme })), toggleDock: () => setWs((w) => ({ ...w, ctxDock: !w.ctxDock })), toggleNavMore: () => setPrefs((p) => ({ ...p, navMore: !p.navMore })),
    understand, createPlan, setDriver, runAssessment, chooseBlueprint, provision: (id) => { void provision(id); }, setProvConfig, descope: () => { void descope(); },
    ingest: () => { void ingest(); }, saveDraft, docState, generateDoc, newDoc, confirmClaim, validateKnowledge: () => { void validateKnowledge(); }, setRev, buildContext, runColdStart: () => { void runColdStart(); }, resolveConflict, comment, recordUpdate,
    lc: lcDo,
    switchFactory, runStage: (n) => { void runStage(n); }, runAllStages: () => { void runAllStages(); }, recommission, acceptFactory,
  };
  return <Ctx.Provider value={{ ws, prefs, dom, rt, fac, kn, lc, journey, lcNote, policyFeedback, lcc: buildLcCtx(all.current, autonomyRows), autonomyRows, gates: gateList, layout, extensions, can, act }}>
    {stateLoaded ? children : <div role="status" className="flex h-screen items-center justify-center text-sm text-muted-foreground">Restoring this browser&apos;s demo workspace…</div>}
  </Ctx.Provider>;
}
