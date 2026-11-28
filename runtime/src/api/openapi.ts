// Generate an OpenAPI 3.1 document from the JSON Schema files. Nothing is hand-copied:
// each schema becomes a component and each route points at one.
import { apiSchemas } from "../reader/index.js";
import { ROUTES } from "./routes.js";

type Json = Record<string, unknown>;

function rewrite(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(rewrite);
  if (typeof node !== "object" || node === null) return node;
  const out: Json = {};
  for (const [k, v] of Object.entries(node as Json)) {
    if (k === "$id" || k === "$schema") continue;
    if (k === "$ref" && typeof v === "string") {
      const hash = v.indexOf("#");
      const frag = hash >= 0 ? v.slice(hash + 1) : "";
      const name = frag.split("/").pop() ?? "";
      const file = hash > 0 ? v.slice(0, hash).replace(".schema.json", "") : "";
      out[k] = `#/components/schemas/${name || titleOf(file)}`;
    } else out[k] = rewrite(v);
  }
  return out;
}
const titleOf = (file: string): string => String((apiSchemas().get(file) ?? {}).title ?? file);

export function buildOpenApi(): Json {
  const schemas: Json = {};
  for (const [file, s] of apiSchemas()) {
    if (file === "common") {
      for (const [name, def] of Object.entries((s.$defs ?? {}) as Json)) schemas[name] = rewrite(def);
    } else schemas[titleOf(file)] = rewrite(s);
  }
  const ref = (file: string) => ({ $ref: `#/components/schemas/${titleOf(file)}` });
  const err = (description: string) => ({ description, content: { "application/json": { schema: ref("error") } } });
  const paths: Json = {};
  for (const r of ROUTES) {
    paths[r.openApiPath] = {
      get: {
        operationId: r.operationId,
        summary: r.summary,
        parameters: r.openApiPath.includes("{id}") ? [{ name: "id", in: "path", required: true, schema: { type: "string" } }] : [],
        responses: {
          "200": { description: "OK", content: { "application/json": { schema: ref(r.schema) } } },
          "403": err("Host header is not local"),
          ...(r.openApiPath.includes("{id}") ? { "404": err("Unknown order") } : {}),
          "405": err("Only GET is supported"),
        },
      },
    };
  }
  return {
    openapi: "3.1.0",
    jsonSchemaDialect: "https://json-schema.org/draft/2020-12/schema",
    info: {
      title: "Loom control tower API",
      version: "1.0.0",
      description: "Read-only local API over the plain factory files. Every datum that is not a plain file value carries source, asOf and estimated.",
      license: { name: "Apache-2.0" },
    },
    servers: [{ url: "http://127.0.0.1:4173" }],
    paths,
    components: { schemas },
  };
}
