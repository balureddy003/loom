// Static interface under /ui/. GET only, an allowlist of files, its own Content-Security-Policy. No new dependency.
import { fileURLToPath } from "node:url";
import type { FastifyInstance } from "fastify";
import { readWebAsset } from "../reader/web-assets.js";

export const UI_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export const defaultWebDir = (): string => fileURLToPath(new URL("../../web", import.meta.url));

export function registerUi(app: FastifyInstance, webDir: string): void {
  const notFound = (reply: import("fastify").FastifyReply) => reply.code(404).send({ error: { code: "not-found", message: "No such file." } });
  const serve = (kind: "index" | "css" | "js", name?: string) => async (_req: unknown, reply: import("fastify").FastifyReply) => {
    const asset = readWebAsset(webDir, kind, name);
    if (!asset) return notFound(reply);
    return reply.header("content-security-policy", UI_CSP).header("referrer-policy", "no-referrer").type(asset.contentType).send(asset.body);
  };
  app.get("/", async (_req, reply) => reply.redirect("/ui/", 302));
  app.get("/ui", async (_req, reply) => reply.redirect("/ui/", 302));
  app.get("/ui/", serve("index"));
  app.get("/ui/app.css", serve("css"));
  app.get<{ Params: { file: string } }>("/ui/js/:file", async (req, reply) => serve("js", req.params.file)(req, reply));
}
