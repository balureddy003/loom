import type { RailStage, RailState } from "@/components/loom/lifecycle-rail";
import { activeGrants, hardOpen, profilesDone, requiredFoundations, type State } from "./store";
import { MODE_LABEL } from "./seed";
import type { WorkItem } from "./types";

export const phaseLabel: Record<string, string> = {
  introduced: "Registered", discovering: "Discovering", discovered: "Discovered", provisioning: "Provisioning", provisioned: "Provisioned, not commissioned", commissioning: "Commissioning", commissioned: "Commissioned",
};

/** One-line autonomy summary. Autonomy is per capability, so this never claims a single factory-wide mode. */
export function autonomySummary(s: State): string {
  const g = activeGrants(s);
  if (!g.length) return "No capabilities granted";
  const modes = Array.from(new Set(g.map((x) => MODE_LABEL[x.mode])));
  return `${g.length} capabilities · ${modes.join(", ")}`;
}

export function nextStep(s: State): { label: string; href: string } {
  const ph = s.factory.phase;
  if (ph === "introduced") return { label: "Run discovery", href: "/factory/setup" };
  if (ph === "discovered" && (!profilesDone(s) || hardOpen(s).length)) return { label: "Resolve profiles and foundations", href: "/factory/setup" };
  if (ph === "discovered") return { label: "Provision the factory", href: "/factory/setup" };
  if (ph === "provisioned" || ph === "commissioning") return { label: "Commission the factory", href: "/factory/setup" };
  if (ph === "commissioned" && !s.work.length) return { label: "Create the first work item", href: "/work/new" };
  return { label: "Open work", href: "/work" };
}

export function attention(s: State): { text: string; href: string }[] {
  const a: { text: string; href: string }[] = [];
  const open = s.unknowns.filter((u) => !u.resolution).length;
  if (open) a.push({ text: `${open} unknowns need an answer`, href: "/factory/setup" });
  if (s.facts.some((f) => f.id === "f8")) a.push({ text: "No contract tests for customer-events", href: "/map" });
  if (s.repos.some((r) => r.name === "billing-batch" && !r.inScope)) a.push({ text: "billing-batch (Heritage) is outside scope until a behavioural baseline exists", href: "/factory/setup" });
  if (s.factory.phase !== "commissioned" && s.factory.discoveredOnce) a.push({ text: "Deployment capabilities are not commissioned", href: "/governance" });
  s.work.filter((w) => w.stage === "planned").forEach((w) => a.push({ text: `Plan for #${w.id} waits for your approval`, href: `/work/${w.id}` }));
  s.work.filter((w) => w.stage === "in-review").forEach((w) => a.push({ text: `#${w.id} is ready for your review`, href: `/work/${w.id}` }));
  s.work.filter((w) => w.stage === "verification-failed").forEach((w) => a.push({ text: `#${w.id} failed verification`, href: `/work/${w.id}` }));
  s.proposals.forEach(() => void 0);
  if (s.proposals.length) a.push({ text: `${s.proposals.length} learned knowledge item(s) to review`, href: "/map" });
  return a;
}

export function lifecycle(s: State, w?: WorkItem): RailStage[] {
  const ph = s.factory.phase;
  const rank: Record<string, number> = { introduced: 0, discovering: 1, discovered: 2, provisioning: 2, provisioned: 3, commissioning: 3, commissioned: 4 };
  const r = rank[ph];
  const st = (i: number): RailState => (i < r ? "done" : i === r ? "now" : "next");
  const factoryPart: RailStage[] = [
    { id: "intake", label: "Intake", state: r >= 1 ? "done" : "now", today: "partial" },
    { id: "discover", label: "Discover", state: st(1) === "done" && r >= 2 ? "done" : r === 1 ? "now" : "next", today: "none" },
    { id: "foundations", label: "Foundations", state: r >= 3 ? "done" : r === 2 ? "now" : "next", today: "partial" },
    { id: "commission", label: "Commission", state: r >= 4 ? "done" : r === 3 ? "now" : "next", today: "none" },
  ];
  const ws = w?.stage;
  const ready = r >= 4;
  const wrank: Record<string, number> = { intake: 0, planned: 0, approved: 1, executing: 1, "verification-failed": 2, "in-review": 3, accepted: 4, declined: 3 };
  const k = ws ? wrank[ws] : -1;
  const pick = (i: number, done: boolean, now: boolean): RailState => (!ready ? "next" : done ? "done" : now ? "now" : "next");
  const workPart: RailStage[] = [
    { id: "plan", label: "Plan", state: pick(0, k >= 1, k === 0 || (ready && k < 0)), today: "partial" },
    { id: "execute", label: "Execute", state: pick(1, k >= 2, k === 1), today: "real" },
    { id: "verify", label: "Verify", state: pick(2, k >= 3, k === 2), today: "real" },
    { id: "release", label: "Release", state: pick(3, k >= 4, k === 3), today: "partial" },
    { id: "operate", label: "Operate", state: "next", today: "none" },
    { id: "learn", label: "Learn", state: ws === "accepted" ? "now" : "next", today: "none" },
  ];
  return [...factoryPart, ...workPart];
}
export { requiredFoundations };
