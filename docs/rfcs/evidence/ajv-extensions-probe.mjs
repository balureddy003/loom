// Probe: how do Ajv custom keywords and extension maps interact with additionalProperties / unevaluatedProperties? Run: node docs/rfcs/evidence/ajv-extensions-probe.mjs (needs npm install at the repo root).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Ajv2020 = require("ajv/dist/2020.js").default ?? require("ajv/dist/2020.js");
const version = require("ajv/package.json").version;
const out = [];
const t = (name, fn) => { try { out.push([name, fn()]); } catch (e) { out.push([name, `THROWS ${String(e.message).split("\n")[0].slice(0, 110)}`]); } };
const ok = (ajv, schema, data) => ajv.compile(schema)(data);
const mk = (o = {}) => new Ajv2020({ strict: false, allErrors: true, ...o });

t("1 additionalProperties:false rejects an undeclared x- key", () => ok(mk(), { type: "object", properties: { a: {} }, additionalProperties: false }, { a: 1, "x-foo": {} }));
t("2 patternProperties ^x- + additionalProperties:false accepts x- keys", () => ok(mk(), { type: "object", properties: { a: {} }, patternProperties: { "^x-": {} }, additionalProperties: false }, { a: 1, "x-foo": {} }));
t("3 declared `extensions` map accepts a vendor key and rejects a bad key", () => {
  const s = { type: "object", properties: { a: {}, extensions: { type: "object", propertyNames: { pattern: "^[a-z][a-z0-9]*(\\.[a-z][a-z0-9-]*)+$" }, additionalProperties: { type: "object" } } }, additionalProperties: false };
  const v = mk().compile(s);
  return `vendor key accepted=${v({ a: 1, extensions: { "com.acme.tracker": { x: 1 } } })}; bad key accepted=${v({ a: 1, extensions: { Bad_Key: {} } })}; top-level extra accepted=${v({ a: 1, extra: 1 })}`;
});
t("3b the same declared `extensions` map under strict:true", () => {
  const v = new Ajv2020({ strict: true, allErrors: true }).compile({ type: "object", properties: { a: {}, extensions: { type: "object", propertyNames: { pattern: "^[a-z][a-z0-9]*(\\.[a-z][a-z0-9-]*)+$" }, additionalProperties: { type: "object" } } }, additionalProperties: false });
  return `compiles; vendor key accepted=${v({ a: 1, extensions: { "com.acme.tracker": { x: 1 } } })}; bad key accepted=${v({ a: 1, extensions: { Bad_Key: {} } })}; top-level extra accepted=${v({ a: 1, extra: 1 })}`;
});
t("4a allOf layer + base additionalProperties:false (layer's property)", () => ok(mk(), { type: "object", properties: { a: {} }, additionalProperties: false, allOf: [{ properties: { b: {} } }] }, { a: 1, b: 2 }));
t("4b allOf layer + base unevaluatedProperties:false (layer's property)", () => ok(mk(), { type: "object", properties: { a: {} }, unevaluatedProperties: false, allOf: [{ properties: { b: {} } }] }, { a: 1, b: 2 }));
t("5a unknown keyword, strict:false (what spec/validate.mjs uses)", () => ok(mk(), { type: "object", "x-loomPermission": "fs.read" }, {}));
t("5b unknown keyword, strict:true", () => ok(new Ajv2020({ strict: true }), { type: "object", "x-loomPermission": "fs.read" }, {}));
t("5c same keyword registered with addKeyword (annotation only), strict:true", () => { const a = new Ajv2020({ strict: true }); a.addKeyword("x-loomPermission"); return ok(a, { type: "object", "x-loomPermission": "fs.read" }, {}); });
t("6 custom validate keyword that inspects property b: does unevaluatedProperties count b as evaluated?", () => {
  const a = mk();
  a.addKeyword({ keyword: "x-checkB", type: "object", validate: (_s, d) => !("b" in d) || typeof d.b === "number" });
  return `b is number, schema declares only a: accepted=${ok(a, { type: "object", properties: { a: {} }, "x-checkB": true, unevaluatedProperties: false }, { a: 1, b: 2 })}`;
});
t("7 macro keyword expanding to {properties:{b}}: counted as evaluated?", () => {
  const a = mk();
  a.addKeyword({ keyword: "x-withB", type: "object", macro: () => ({ properties: { b: { type: "number" } } }) });
  return `accepted=${ok(a, { type: "object", properties: { a: {} }, "x-withB": true, unevaluatedProperties: false }, { a: 1, b: 2 })}`;
});
t("8 per-vendor schema via patternProperties + $ref, unknown vendor stays opaque", () => {
  const a = mk();
  a.addSchema({ $id: "https://example.test/acme.json", type: "object", properties: { project: { type: "string" } }, required: ["project"], additionalProperties: false });
  const s = { type: "object", properties: { extensions: { type: "object", patternProperties: { "^com\\.acme\\.tracker$": { $ref: "https://example.test/acme.json" } }, additionalProperties: { type: "object" } } }, additionalProperties: false };
  const v = a.compile(s);
  return `registered ok=${v({ extensions: { "com.acme.tracker": { project: "P" } } })}; registered bad=${v({ extensions: { "com.acme.tracker": { project: 1 } } })}; unknown vendor ok=${v({ extensions: { "org.other.thing": { anything: 1 } } })}; non-object extension ok=${v({ extensions: { "org.other.thing": 5 } })}`;
});
console.log(`ajv ${version}`);
for (const [n, r] of out) console.log(`${n}\n    -> ${r}`);
