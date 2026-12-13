import { resolve } from "node:path";
import { PilotError, pilotRepository } from "@/lib/pilot-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });

async function input(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json") || !request.body) {
    throw new PilotError(415, "Send a JSON request.");
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.length;
      if (size > 100 * 1024) {
        await reader.cancel();
        throw new PilotError(413, "Pilot request is too large.");
      }
      chunks.push(next.value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) throw new PilotError(400, "Invalid JSON.");
    throw error;
  } finally {
    reader.releaseLock();
  }
}

async function handle(request: Request) {
  try {
    if (process.env.LOOM_LOCAL_PILOT !== "1") throw new PilotError(503, "Shared pilot mode is disabled on this server.");
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const origin = request.headers.get("origin");
    // Next can normalize the request URL host to localhost even when the browser uses 127.0.0.1.
    const host = request.headers.get("host") ?? "";
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/.test(host) ||
        (origin && origin !== `http://${host}` && origin !== `https://${host}`)) {
      throw new PilotError(403, "Use the pilot from its own loopback origin.");
    }
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const repository = pilotRepository(resolve(process.env.LOOM_PILOT_DIR ?? ".loom-pilot"));
    const templates = url.searchParams.has("templates");
    if (templates && request.method === "GET") return reply({ templates: repository.listTemplates() });
    if (templates && id) return reply({ template: repository.publish(id, token, await input(request)) }, 201);
    if (request.method === "GET") return reply({ view: repository.read(id ?? "", token) });
    const data = await input(request);
    return id ? reply(await repository.command(id, token, data)) : reply(repository.create(data), 201);
  } catch (error) {
    if (error instanceof PilotError) return reply({ error: error.message }, error.status);
    return reply({ error: "The local pilot store could not complete the request." }, 500);
  }
}

export const GET = handle;
export const POST = handle;
