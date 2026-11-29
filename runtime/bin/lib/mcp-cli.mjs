// `loom mcp`: read-only MCP server on stdio. Stdout belongs to the protocol, so messages go to stderr.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { buildMcpServer } from "./mcp.mjs";
import { guard, resolveTarget } from "./workspace-cli.mjs";

export async function mcpCmd(o) {
  let target;
  const code = guard(() => { target = resolveTarget(o); return 0; }, process.stderr, process.stderr);
  if (code !== 0) return code;
  const server = buildMcpServer(target);
  const closed = new Promise((resolve) => { server.onclose = resolve; });
  await server.connect(new StdioServerTransport());
  process.stdin.on("end", () => { void server.close(); }); // the SDK transport does not notice stdin closing
  process.stderr.write(`loom mcp: read-only server for factory ${target.factoryId} on stdio\n`);
  await closed; // until the client closes stdin
  return 0;
}
