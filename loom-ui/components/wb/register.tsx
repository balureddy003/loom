"use client";
import type { ComponentType } from "react";
import type { EvidenceBasis } from "@/lib/evidence-basis";
import { registerComponent, type ExtProps } from "@/lib/wb/registry";
import { ConversationView } from "./view-conversation";
import { MapView } from "./view-map";
import { PlanView } from "./view-plan";
import { ExecutionView } from "./view-execution";
import { CodeView } from "./view-code";
import { VerifyView } from "./view-verify";
import { DeliveryView } from "./view-delivery";
import { AgentsView, ExtensionsView, WorkspaceView } from "./view-misc";
import { FactoryAssess, FactoryBlueprint, FactoryDiscover, FactoryOverview } from "./view-factory";
import { FactorySetup } from "./view-setup";
import { FactoryCommission } from "./view-commission";
import { KnowledgeDocs, KnowledgeHealth, KnowledgePassport, KnowledgeSearch, KnowledgeSources } from "./view-knowledge";
import { Contracts } from "./view-lc-contracts";
import { Frontier } from "./view-lc-frontier";
import { ControlPlane } from "./view-control";
import { SoftwareEstate, Requirements, Estimation } from "./view-lc-plan";
import { Architecture, Development, Verification } from "./view-lc-arch";
import { Release, SoftwareOps, Evolution } from "./view-lc-deliver";
import { Economics, FactoryEvolve, FactoryOps, Governance } from "./view-lc-factory";
import { KnowledgeExplorer, KnowledgeGraph, KnowledgeTimeline } from "./view-kn-more";
import { FactoryRegistry, UxDesign } from "./view-lc-more";
import { Eyebrow, MockNote } from "./atoms";

/** Example extension components. They receive only { selection, config }, never the store. */
function ContractsView({ config }: ExtProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 md:px-8">
      <Eyebrow>Extension · API management</Eyebrow><h2 className="text-xl font-semibold">API contracts</h2>
      <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 font-medium">Contract</th><th className="font-medium">Version</th><th className="font-medium">Known consumers</th></tr></thead>
        <tbody className="divide-y"><tr><td className="py-2 font-mono text-xs">GET /customers</td><td>1.8</td><td>customer-web, billing-batch (inferred)</td></tr><tr><td className="py-2 font-mono text-xs">GET /customers/{"{id}"}</td><td>1.8</td><td>customer-web</td></tr></tbody></table>
      <p className="text-xs text-muted-foreground">Catalogue: <span className="font-mono">{config.catalogue}</span></p><MockNote>Rendered by the extension through the registry.</MockNote>
    </div>
  );
}
function ApiPanel({ selection }: ExtProps) { return <p className="p-3 text-sm">{selection === "list" ? "GET /customers: contract v1.8, 2 known consumers, no breaking-change flags." : "Select GET /customers on the map to see its contract."}</p>; }
function RuntimePanel({ selection, config }: ExtProps) { return <p className="p-3 text-sm">{selection ? `Runtime for ${selection} over ${config.window}: p95 220 ms, error rate 0.2% (example).` : "Select an element to see runtime signals."}</p>; }

const register = (id: string, component: ComponentType<ExtProps>, basis: EvidenceBasis, detail: string) =>
  registerComponent(id, { component, basis, detail });

register("view.conversation", ConversationView, "scripted", "Replies and plans use a prepared scenario.");
register("view.map", MapView, "scripted", "Repository relationships come from the sample workspace.");
register("view.plan", PlanView, "scripted", "The draft plan is seeded. Plan approval changes this demo session.");
register("view.execution", ExecutionView, "scripted", "Run events and spend are simulated. Pause and resume control this demo.");
register("view.code", CodeView, "scripted", "The diff and files come from the sample change.");
register("view.verify", VerifyView, "scripted", "Check outputs come from a sample run. Review actions update this session.");
register("view.delivery", DeliveryView, "scripted", "The delivery package and unsigned receipt use the sample change.");
register("view.agents", AgentsView, "scripted", "Agent identities and activity come from the demo.");
register("view.extensions", ExtensionsView, "enforced", "The Workbench applies its local extension allow-list. Extension data is illustrative.");
register("view.workspace", WorkspaceView, "enforced", "Layout resolution applies the local organization locks.");
register("ext.contracts", ContractsView, "scripted", "The extension shows sample API contracts.");
register("ext.apiPanel", ApiPanel, "scripted", "Contract details are examples.");
register("ext.runtimePanel", RuntimePanel, "scripted", "Runtime measurements are examples.");
register("view.f-overview", FactoryOverview, "scripted", "Factory and commissioning inputs come from the selected demo.");
register("view.f-discover", FactoryDiscover, "scripted", "Discovery shows example assets and unknowns.");
register("view.f-assess", FactoryAssess, "estimate", "Readiness and complexity ratings are inferred from demo inputs.");
register("view.f-blueprint", FactoryBlueprint, "estimate", "Options and sizing are illustrative estimates.");
register("view.f-setup", FactorySetup, "scripted", "Provisioning steps simulate local demo state.");
register("view.f-commission", FactoryCommission, "scripted", "Commissioning checks run local rules on sample inputs.");
register("view.k-sources", KnowledgeSources, "scripted", "Source availability and ingestion use a sample workspace.");
register("view.k-docs", KnowledgeDocs, "scripted", "Starter documents are examples. Edits and review decisions change this session.");
register("view.k-passport", KnowledgePassport, "scripted", "The passport summarizes the sample workspace.");
register("view.k-search", KnowledgeSearch, "scripted", "Search runs over example documents and claims.");
register("view.k-health", KnowledgeHealth, "scripted", "The health checks use the example knowledge corpus.");
register("view.l-estate", SoftwareEstate, "scripted", "Assets and baselines are examples.");
register("view.l-req", Requirements, "scripted", "The transcript and extracted requirements are examples.");
register("view.l-est", Estimation, "estimate", "Time, effort, and cost are estimates from demo inputs.");
register("view.l-arch", Architecture, "scripted", "Architecture alternatives use a sample change.");
register("view.l-dev", Development, "scripted", "Build and execution evidence is simulated.");
register("view.l-verif", Verification, "scripted", "Test and comparison outputs are simulated.");
register("view.l-release", Release, "scripted", "Release events are simulated. The local workflow applies its approval rules.");
register("view.l-ops", SoftwareOps, "scripted", "Service telemetry and incidents come from examples.");
register("view.l-evolve", Evolution, "scripted", "Findings and downstream effects use the sample estate.");
register("view.f-ops", FactoryOps, "scripted", "Factory incidents and recovery are simulated.");
register("view.f-evolve", FactoryEvolve, "scripted", "Experiment measurements are examples.");
register("view.g-policy", Governance, "enforced", "These rules gate Workbench demo actions. They do not grant runtime permissions.");
register("view.economics", Economics, "scripted", "Historical delivery costs and comparisons use a sample series.");
register("view.k-explorer", KnowledgeExplorer, "scripted", "The explorer uses demo knowledge records.");
register("view.k-graph", KnowledgeGraph, "scripted", "Relationships come from the example knowledge corpus.");
register("view.k-timeline", KnowledgeTimeline, "scripted", "The timeline includes example events and actions in this session.");
register("view.l-ux", UxDesign, "scripted", "Design alternatives and accessibility results use the sample workflow.");
register("view.f-registry", FactoryRegistry, "scripted", "Listed factories are demo workspaces.");
register("view.c-plane", ControlPlane, "scripted", "Counts reflect this demo session. Trends and examples are illustrative.");
register("view.f-frontier", Frontier, "estimate", "Routing and adoption ratings are calculated from sample measurements.");
register("view.l-contracts", Contracts, "scripted", "Seeded contracts and drift samples are examples. Edits are local to this session.");
