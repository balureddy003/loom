// Opt-in write API for the local server (order ord_000007, 007a). A Fastify plugin registered by bin/serve.mjs only with --write.
// buildServer (src/api) stays GET-only; without this plugin every write URL is 405.
// Same origin as the read API and the UI, so there is no CORS. Every POST passes these checks, in this order, and any failure writes nothing:
//   1 Host allowlist (DNS rebinding)   2 Origin exactly equal to http://<Host>   3 Sec-Fetch-Site same-origin when present
//   4 Content-Type application/json only   5 session token (constant-time compare)   6 at most 30 writes a minute   7 body at most 32 KiB
// The token is held in memory by the caller, never written to disk or printed here. All disk writes go through ./write.mjs.
// Local-user trust only: this is a guard against web pages and other origins, not authentication of people.
import { createHash, timingSafeEqual } from "node:crypto";
import { COST_SOURCES, createOrderAudited, createPack, recordCost, setOrderState } from "./write.mjs";
import { WorkspaceError } from "./workspace.mjs";

export const BODY_LIMIT = 32 * 1024;
export const RATE_PER_MINUTE = 30;
const PREFIX = "/api/v1/write";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const err = (code, message, extra = {}) => ({ error: { code, message, ...extra } });

function isLocalHost(header) {
  if (!header) return false;
  const h = header.toLowerCase();
  const host = h.startsWith("[") ? h.slice(0, h.indexOf("]") + 1) : (h.split(":")[0] ?? "");
  return LOCAL_HOSTS.has(host);
}
const digest = (s) => createHash("sha256").update(String(s)).digest();
const sameToken = (given, token) => timingSafeEqual(digest(given), digest(token));

const STATUS = { "unknown-order": 404, missing: 404, exists: 409, "wip-limit": 409, "stop-the-line": 409, "bad-transition": 409, confined: 403, locked: 503, "stale-lock": 503 };

/** Pick the allowed fields of a body. Unknown fields are refused, never ignored. Returns { value } or { problem }. */
function pick(body, allowed, label = "request") {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { problem: `${label} must be a JSON object` };
  const unknown = Object.keys(body).filter((k) => !allowed.includes(k));
  if (unknown.length) return { problem: `${label} has fields this API does not accept: ${unknown.map((k) => JSON.stringify(k.slice(0, 40))).join(", ")}. Accepted: ${allowed.join(", ")}` };
  return { value: body };
}

export function registerWriteApi(app, { root, factory, token, now }) {
  if (typeof token !== "string" || token.length < 32) throw new Error("registerWriteApi needs a session token of at least 32 characters");
  const clock = now ?? (() => new Date());
  const hits = [];

  const guard = async (req, reply) => {
    const host = req.headers.host;
    const refuse = (status, code, message) => reply.code(status).send(err(code, message));
    if (!isLocalHost(host)) return refuse(403, "host-not-allowed", "Only localhost, 127.0.0.1 and [::1] are accepted as Host.");
    if (req.headers.origin !== `http://${host}`) return refuse(403, "origin-not-allowed", "Writes must come from this page's own origin.");
    const fetchSite = req.headers["sec-fetch-site"];
    if (fetchSite !== undefined && fetchSite !== "same-origin") return refuse(403, "cross-site", "Cross-site requests are refused.");
    const type = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
    if (type !== "application/json") return refuse(415, "unsupported-media-type", "Send the body as application/json.");
    const given = req.headers["x-loom-token"];
    if (typeof given !== "string" || given === "" || !sameToken(given, token)) return refuse(401, "bad-token", "Missing or wrong session token. Open the address printed in the terminal where the server started.");
    const t = clock().getTime();
    while (hits.length && t - hits[0] >= 60_000) hits.shift();
    if (hits.length >= RATE_PER_MINUTE) {
      reply.header("retry-after", String(Math.max(1, Math.ceil((60_000 - (t - hits[0])) / 1000))));
      return refuse(429, "rate-limited", `At most ${RATE_PER_MINUTE} writes a minute. Wait a moment and try again.`);
    }
    hits.push(t);
    return undefined;
  };

  const undoHint = (paths) => ({
    restore: paths.filter((p) => p.change === "modified").map((p) => p.path),
    remove: paths.filter((p) => p.change === "created").map((p) => p.path),
    how: "Paths are absolute. From any folder inside the git repository: git restore -- <restore paths>. Restoring ledger.yaml reverts ALL earlier writes to it, not just this one. Created paths are new files: delete them (git clean -f -- <remove paths>), git restore does not remove them.",
  });

  const handle = (fields, run) => async (req, reply) => {
    const { value, problem } = pick(req.body, fields);
    if (problem) return reply.code(400).send(err("invalid", problem, { problems: [problem] }));
    try {
      const result = run(value);
      return { ok: true, ...result, undo: undoHint(result.paths) };
    } catch (e) {
      if (e instanceof WorkspaceError) {
        const status = STATUS[e.code] ?? 400;
        return reply.code(status).send(err(e.code, e.problems.join(". "), { problems: e.problems, ...(e.details ? { details: e.details } : {}) }));
      }
      return reply.code(500).send(err("internal", "The write could not be completed. Nothing is known to have changed; check the files."));
    }
  };
  const base = { root, factoryId: factory, now: clock };

  app.register(
    async (scope) => {
      scope.removeAllContentTypeParsers();
      scope.addContentTypeParser("application/json", { parseAs: "string", bodyLimit: BODY_LIMIT }, (_req, body, done) => {
        try {
          done(null, JSON.parse(body));
        } catch {
          done(Object.assign(new Error("invalid json"), { statusCode: 400 }));
        }
      });
      scope.addHook("onRequest", guard);
      scope.setErrorHandler((e, _req, reply) => {
        const status = e.statusCode ?? 500;
        if (status === 413) return reply.code(413).send(err("body-too-large", `The request body is larger than ${BODY_LIMIT / 1024} KiB.`));
        if (status === 400) return reply.code(400).send(err("invalid-json", "The body is not valid JSON."));
        if (status === 415) return reply.code(415).send(err("unsupported-media-type", "Send the body as application/json."));
        return reply.code(500).send(err("internal", "The request could not be served."));
      });
      const opts = { bodyLimit: BODY_LIMIT };
      scope.post("/orders", opts, handle(["title", "outcome", "gates", "price", "costCeiling", "currency", "dependsOn", "catalogItem", "loop"], (b) => createOrderAudited({ ...base, ...b })));
      scope.post("/packs", opts, handle(["id", "title", "owner", "source"], (b) => {
        const s = pick(b.source, ["type", "ref", "sensitivity"], "source");
        if (s.problem) throw new WorkspaceError([s.problem]);
        return createPack({ ...base, id: b.id, title: b.title, owner: b.owner, source: s.value });
      }));
      scope.post("/cost", opts, handle(["orderId", "units", "source", "note"], (b) => recordCost({ ...base, id: b.orderId, units: b.units, source: b.source, note: b.note })));
      scope.post("/state", opts, handle(["orderId", "to", "override"], (b) => setOrderState({ ...base, id: b.orderId, to: b.to, override: b.override })));
    },
    { prefix: PREFIX },
  );
  return { routes: ["orders", "packs", "cost", "state"].map((r) => `POST ${PREFIX}/${r}`), costSources: COST_SOURCES };
}
