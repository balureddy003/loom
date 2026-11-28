// Read-only local server. Bound to 127.0.0.1, GET only, Host header checked, no CORS headers.
import Fastify, { type FastifyInstance } from "fastify";
import { readSnapshot } from "../reader/index.js";
import { buildOpenApi } from "./openapi.js";
import { orderBody } from "./project.js";
import { ROUTES } from "./routes.js";
import { defaultWebDir, registerUi } from "./ui.js";

export interface ServerOptions {
  root: string;
  factory: string;
  /** Injectable clock for tests. */
  now?: () => Date;
  /** Folder with index.html, app.css and dist/*.js. Defaults to runtime/web. */
  webDir?: string;
}
export interface BuiltServer {
  app: FastifyInstance;
  /** Every route Fastify registered, as "METHOD path". */
  routes: string[];
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
export function isLocalHost(header: string | undefined): boolean {
  if (!header) return false;
  const h = header.toLowerCase();
  const host = h.startsWith("[") ? h.slice(0, h.indexOf("]") + 1) : (h.split(":")[0] ?? "");
  return LOCAL_HOSTS.has(host);
}

const errorBody = (code: string, message: string) => ({ error: { code, message } });

export function buildServer(opts: ServerOptions): BuiltServer {
  const app = Fastify({ logger: false, exposeHeadRoutes: false });
  const routes: string[] = [];
  app.addHook("onRoute", (r) => {
    for (const m of [r.method].flat()) routes.push(`${m} ${r.url}`);
  });
  const clock = opts.now ?? (() => new Date());
  let openApi: unknown;

  app.addHook("onRequest", async (req, reply) => {
    if (!isLocalHost(req.headers.host)) {
      return reply.code(403).send(errorBody("host-not-allowed", "Only localhost, 127.0.0.1 and [::1] are accepted as Host."));
    }
  });
  app.addHook("onSend", async (_req, reply) => {
    reply.header("cache-control", "no-store");
    reply.header("x-content-type-options", "nosniff");
    if (!reply.hasHeader("content-security-policy")) reply.header("content-security-policy", "default-src 'none'");
  });
  app.setNotFoundHandler((req, reply) => {
    if (req.method !== "GET") return reply.code(405).header("allow", "GET").send(errorBody("method-not-allowed", "This API is read-only: only GET is supported."));
    return reply.code(404).send(errorBody("not-found", "No such route."));
  });
  app.setErrorHandler((_err, _req, reply) => reply.code(500).send(errorBody("internal", "The request could not be served.")));

  for (const r of ROUTES) {
    const url = `/api/v1${r.path}`;
    if (r.schema === "health") {
      app.get(url, async () => ({ status: "ok", apiVersion: "1", readOnly: true, factory: opts.factory }));
    } else if (r.schema === "openapi") {
      app.get(url, async () => (openApi ??= buildOpenApi()));
    } else if (r.schema === "order") {
      app.get<{ Params: { id: string } }>(url, async (req, reply) => {
        const body = orderBody(readSnapshot(opts.root, opts.factory, clock()), req.params.id);
        return body ?? reply.code(404).send(errorBody("order-not-found", "No order with that id."));
      });
    } else {
      const build = r.body;
      if (!build) throw new Error(`route ${r.path} has no body builder`);
      app.get(url, async () => build(readSnapshot(opts.root, opts.factory, clock())));
    }
  }
  registerUi(app, opts.webDir ?? defaultWebDir());
  return { app, routes };
}
