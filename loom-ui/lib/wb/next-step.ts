import type { DomainState, FactoryState, RuntimeState } from "./store";

export type NextStep = { label: string; why: string; view: string } | null;

/** One recommended move for the current state. Pure: used by the Next step bar and the factory overview. */
export function nextStep(s: { fac: FactoryState; dom: DomainState; rt: RuntimeState; kn: { ingested: boolean }; gateStale: boolean; level: number; stagesRun: number }): NextStep {
  const { fac, dom, rt, kn } = s;
  if (!fac.assessedWith) return { label: "Run the assessment", why: "Loom needs to look at the repository before anything else.", view: "f-discover" };
  if (!fac.blueprints.length) return { label: "Choose a blueprint", why: "The blueprint decides how this factory is set up.", view: "f-blueprint" };
  if (s.level < 12) return { label: "Provision the dev environment", why: `${s.level} of 12 environment checks are validated.`, view: "f-setup" };
  if (!kn.ingested) return { label: "Ingest knowledge sources", why: "Agents need documented context to work from.", view: "k-sources" };
  if (s.stagesRun < 6) return { label: "Run commissioning", why: `${s.stagesRun} of 6 commissioning stages have run.`, view: "f-commission" };
  if (!fac.acceptance) return { label: "Decide on acceptance", why: "Commissioning is done; a person has to accept it.", view: "f-commission" };
  if (s.gateStale) return { label: "Re-commission", why: "Something changed since the last commissioning.", view: "f-commission" };
  if (rt.pending) return { label: "Decide on the agent's request", why: "An agent is waiting for approval.", view: "execution" };
  if (dom.evidence.some((e) => e.state === "needs-review" || e.state === "failed")) return { label: "Review the evidence", why: "Some checks failed or need a person's review.", view: "verify" };
  switch (dom.stage) {
    case "empty": return { label: "Describe the change you want", why: "Start the conversation with a goal.", view: "conversation" };
    case "analysed": return { label: "Create a plan", why: "Analysis is done; the plan comes next.", view: "plan" };
    case "plan-draft": return { label: "Review and approve the plan", why: "No agent starts until you approve.", view: "plan" };
    case "plan-approved": return { label: "Start execution", why: "The plan is approved.", view: "execution" };
    case "executing": return { label: "Watch execution", why: "An agent is working on the approved plan.", view: "execution" };
    case "executed": case "verifying": return { label: "Run verification", why: "Code changed; it has not been checked yet.", view: "verify" };
    case "verified": return dom.delivery === "ready" ? { label: "Approve the outcome", why: "All checks are in.", view: "delivery" } : { label: "Prepare delivery", why: "Verification passed.", view: "delivery" };
    default: return dom.delivery === "ready" ? { label: "Approve the outcome", why: "All checks are in.", view: "delivery" } : null;
  }
}
