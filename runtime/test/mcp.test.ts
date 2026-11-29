import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { buildMcpServer } from "../bin/lib/mcp.mjs";
import { createOrder, initWorkspace } from "../bin/lib/workspace.mjs";
import { hashTree } from "./helpers.js";

async function connect() {
  const dir = mkdtempSync(join(tmpdir(), "mcp-"));
  initWorkspace({ dir, id: "mf" });
  const root = join(dir, ".loom");
  createOrder({ root, factoryId: "mf", title: "A", outcome: "o", gates: ["g"], price: 8, costCeiling: 5 });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await buildMcpServer({ root, factoryId: "mf" }).connect(a);
  const client = new Client({ name: "t", version: "1" });
  await client.connect(b);
  return { client, root };
}
const body = (r: unknown) => JSON.parse(((r as { content: { text: string }[] }).content[0] as { text: string }).text);

describe("read-only MCP server", () => {
  it("lists three read-only tools with plain JSON Schema inputs", async () => {
    const { client } = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["cost_summary", "list_orders", "show_order"]);
    expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);
  });
  it("answers list, show and cost from the files and writes nothing", async () => {
    const { client, root } = await connect();
    const before = hashTree(root);
    expect(body(await client.callTool({ name: "list_orders", arguments: {} })).orders[0].id).toBe("ord_000001");
    expect(body(await client.callTool({ name: "show_order", arguments: { id: "ord_000001" } })).title).toBe("A");
    const cost = body(await client.callTool({ name: "cost_summary", arguments: {} }));
    expect(cost).toMatchObject({ ordersCounted: 1, ceilingUnits: 5, unrecordedCost: ["ord_000001"] });
    expect(hashTree(root)).toBe(before);
  });
  it("refuses a bad id and an unknown tool without crashing", async () => {
    const { client } = await connect();
    expect((await client.callTool({ name: "show_order", arguments: { id: "../../etc" } })).isError).toBe(true);
    expect((await client.callTool({ name: "show_order", arguments: { id: "ord_999999" } })).isError).toBe(true);
    expect((await client.callTool({ name: "delete_order", arguments: {} })).isError).toBe(true);
  });
});
