"use client";
import { registerComponent, type ExtProps } from "@/lib/wb/registry";
import { ConversationView } from "./view-conversation";
import { MapView } from "./view-map";
import { PlanView } from "./view-plan";
import { ExecutionView } from "./view-execution";
import { CodeView } from "./view-code";
import { VerifyView } from "./view-verify";
import { DeliveryView } from "./view-delivery";
import { AgentsView, EconomicsView, ExtensionsView, WorkspaceView } from "./view-misc";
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

registerComponent("view.conversation", ConversationView);
registerComponent("view.map", MapView);
registerComponent("view.plan", PlanView);
registerComponent("view.execution", ExecutionView);
registerComponent("view.code", CodeView);
registerComponent("view.verify", VerifyView);
registerComponent("view.delivery", DeliveryView);
registerComponent("view.agents", AgentsView);
registerComponent("view.economics", EconomicsView);
registerComponent("view.extensions", ExtensionsView);
registerComponent("view.workspace", WorkspaceView);
registerComponent("ext.contracts", ContractsView);
registerComponent("ext.apiPanel", ApiPanel);
registerComponent("ext.runtimePanel", RuntimePanel);
registerComponent("view.f-overview", FactoryOverview);
registerComponent("view.f-discover", FactoryDiscover);
registerComponent("view.f-assess", FactoryAssess);
registerComponent("view.f-blueprint", FactoryBlueprint);
registerComponent("view.f-setup", FactorySetup);
registerComponent("view.f-commission", FactoryCommission);
registerComponent("view.k-sources", KnowledgeSources);
registerComponent("view.k-docs", KnowledgeDocs);
registerComponent("view.k-passport", KnowledgePassport);
registerComponent("view.k-search", KnowledgeSearch);
registerComponent("view.k-health", KnowledgeHealth);
registerComponent("view.l-estate", SoftwareEstate);
registerComponent("view.l-req", Requirements);
registerComponent("view.l-est", Estimation);
registerComponent("view.l-arch", Architecture);
registerComponent("view.l-dev", Development);
registerComponent("view.l-verif", Verification);
registerComponent("view.l-release", Release);
registerComponent("view.l-ops", SoftwareOps);
registerComponent("view.l-evolve", Evolution);
registerComponent("view.f-ops", FactoryOps);
registerComponent("view.f-evolve", FactoryEvolve);
registerComponent("view.g-policy", Governance);
registerComponent("view.economics", Economics);
registerComponent("view.k-explorer", KnowledgeExplorer);
registerComponent("view.k-graph", KnowledgeGraph);
registerComponent("view.k-timeline", KnowledgeTimeline);
registerComponent("view.l-ux", UxDesign);
registerComponent("view.f-registry", FactoryRegistry);
registerComponent("view.c-plane", ControlPlane);
registerComponent("view.f-frontier", Frontier);
registerComponent("view.l-contracts", Contracts);
