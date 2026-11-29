// Read-only MCP server (Model Context Protocol, official SDK, MIT) over plain factory files. Tools: list_orders, show_order, cost_summary.
// Uses the SDK's low-level Server so tool inputs are plain JSON Schema (no second schema language). It only reads: it calls listOrders and
// showOrder from workspace.mjs, which never write. Costs are labelled estimates exactly as the CLI shows them. Transport (stdio) is chosen by the caller.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { listOrders, showOrder, WorkspaceError } from "./workspace.mjs";

const TOOLS = [
  { name: "list_orders", description: "List every order in the factory with state, cost spent (estimate unless stated), cost ceiling and whether it is over the ceiling.", inputSchema: { type: "object", properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true } },
  { name: "show_order", description: "Show one order: outcome, state, dependencies, price, ceiling, spent, bill of context and acceptance checks.", inputSchema: { type: "object", properties: { id: { type: "string", pattern: "^ord_[0-9a-z]{6,}$" } }, required: ["id"], additionalProperties: false }, annotations: { readOnlyHint: true } },
  { name: "cost_summary", description: "Total cost spent against total ceilings across orders, and which orders are over their ceiling. All figures are estimates unless an order says otherwise.", inputSchema: { type: "object", properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true } },
];

const text = (value) => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });
const failure = (message) => ({ isError: true, content: [{ type: "text", text: message }] });

export function buildMcpServer({ root, factoryId, version = "0.1.0" }) {
  const server = new Server({ name: `loom-${factoryId}`, version }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const target = { root, factoryId };
    try {
      if (params.name === "list_orders") return text(listOrders(target));
      if (params.name === "show_order") {
        const id = params.arguments?.id;
        if (typeof id !== "string" || !/^ord_[0-9a-z]{6,}$/.test(id)) return failure("id must look like ord_000001");
        return text(showOrder({ ...target, id }));
      }
      if (params.name === "cost_summary") {
        const { orders, warnings } = listOrders(target);
        const spent = orders.reduce((a, o) => a + (o.costUnits ?? 0), 0);
        const ceiling = orders.reduce((a, o) => a + (o.ceiling ?? 0), 0);
        return text({ ordersCounted: orders.length, spentUnits: Math.round(spent * 100) / 100, ceilingUnits: ceiling, estimated: orders.some((o) => o.estimated !== false), overCeiling: orders.filter((o) => o.over).map((o) => o.id), unrecordedCost: orders.filter((o) => o.costUnits === null).map((o) => o.id), warnings });
      }
      return failure(`unknown tool ${String(params.name).slice(0, 60)}`);
    } catch (e) {
      if (e instanceof WorkspaceError) return failure(e.problems.join(". "));
      return failure("the factory files could not be read");
    }
  });
  return server;
}
