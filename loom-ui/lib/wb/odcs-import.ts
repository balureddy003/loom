/* ODCS-shaped import. A small YAML subset parser (maps, lists, scalars, comments) plus structural checks.
   It is NOT the official ODCS JSON Schema: it checks what this prototype understands and warns about the rest. */
import type { Body, FType, QA, Sla } from "./contracts";
type Y = string | number | boolean | null | Y[] | { [k: string]: Y };
interface L { n: number; ind: number; text: string }
const scalar = (s: string): Y => {
  const t = s.trim();
  if (t === "" || t === "~" || t === "null") return null;
  if (t === "[]") return []; if (t === "{}") return {};
  if (t === "true") return true; if (t === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  if (t.startsWith('"')) { const m = t.match(/^"((?:[^"\\]|\\.)*)"/); if (m) { try { return JSON.parse(`"${m[1]}"`); } catch { return m[1]; } } }
  if (t.startsWith("'")) { const m = t.match(/^'((?:[^']|'')*)'/); if (m) return m[1].replace(/''/g, "'"); }
  return t.replace(/\s+#.*$/, "");
};
export function parseYaml(text: string): Y {
  const lines: L[] = [];
  text.replace(/\r/g, "").split("\n").forEach((raw, i) => { if (/^\s*(#.*)?$/.test(raw)) return; if (/\t/.test(raw.match(/^\s*/)![0])) throw new Error(`Line ${i + 1}: tabs are not allowed for indentation.`); lines.push({ n: i + 1, ind: raw.match(/^ */)![0].length, text: raw.trim() }); });
  let pos = 0;
  const keyRe = /^([A-Za-z0-9_.-]+):(?:\s+(.*))?$/;
  function block(ind: number): Y {
    if (pos >= lines.length) return null;
    if (lines[pos].text === "[]" || lines[pos].text === "{}") return scalar(lines[pos++].text);
    if (lines[pos].text === "-" || lines[pos].text.startsWith("- ")) {
      const arr: Y[] = [];
      while (pos < lines.length && lines[pos].ind === ind && (lines[pos].text === "-" || lines[pos].text.startsWith("- "))) {
        const l = lines[pos]; const rest = l.text === "-" ? "" : l.text.slice(2).trim();
        if (!rest) { pos++; arr.push(pos < lines.length && lines[pos].ind > ind ? block(lines[pos].ind) : null); }
        else if (keyRe.test(rest) && !rest.startsWith('"')) { lines[pos] = { n: l.n, ind: ind + 2, text: rest }; arr.push(block(ind + 2)); }
        else { pos++; arr.push(scalar(rest)); }
      }
      return arr;
    }
    const obj: { [k: string]: Y } = {};
    while (pos < lines.length && lines[pos].ind === ind && !lines[pos].text.startsWith("- ") && lines[pos].text !== "-") {
      const l = lines[pos]; const m = l.text.match(keyRe); if (!m) throw new Error(`Line ${l.n}: expected "key: value", found “${l.text.slice(0, 40)}”.`);
      pos++;
      if (m[2] !== undefined && m[2] !== "") obj[m[1]] = scalar(m[2]);
      else if (pos < lines.length && (lines[pos].ind > ind || (lines[pos].ind === ind && (lines[pos].text.startsWith("- ") || lines[pos].text === "-")))) obj[m[1]] = block(lines[pos].ind);
      else obj[m[1]] = null;
    }
    if (pos < lines.length && lines[pos].ind > ind) throw new Error(`Line ${lines[pos].n}: unexpected indentation.`);
    return obj;
  }
  const v = block(lines.length ? lines[0].ind : 0);
  if (pos < lines.length) throw new Error(`Line ${lines[pos].n}: could not read this line.`);
  return v;
}
const TYPE_MAP: Record<string, FType> = { string: "string", integer: "integer", int: "integer", number: "number", decimal: "number", double: "number", float: "number", boolean: "boolean", timestamp: "timestamp", date: "timestamp", datetime: "timestamp", object: "object", array: "object" };
export const KNOWN_ASSETS = ["customer-api", "customer-web", "billing-batch"];
export interface Imported { id: string; name: string; assetId: string; kind: "API" | "Event stream" | "Data export"; version: string; owner: string | null; support: string | null; body: Body }
export interface ImportResult { problems: string[]; warnings: string[]; value: Imported | null }
const obj = (y: Y | undefined): { [k: string]: Y } | null => (y && typeof y === "object" && !Array.isArray(y) ? y : null);
export function readOdcs(text: string): ImportResult {
  const problems: string[] = [], warnings: string[] = [];
  let doc: Y; try { doc = parseYaml(text); } catch (e) { return { problems: [(e as Error).message], warnings, value: null }; }
  const d = obj(doc); if (!d) return { problems: ["The document must be a YAML map with fields like kind, id and schema."], warnings, value: null };
  if (d.kind !== "DataContract") problems.push(`kind must be DataContract (found ${JSON.stringify(d.kind ?? null)}).`);
  for (const k of ["id", "name"]) if (typeof d[k] !== "string" || !String(d[k]).trim()) problems.push(`${k} is required.`);
  if (d.version === null || d.version === undefined) problems.push("version is required."); 
  if (typeof d.id === "string" && !/^[A-Za-z][A-Za-z0-9_-]{2,40}$/.test(d.id)) problems.push("id must be 3 to 41 characters: letters, digits, dash or underscore, starting with a letter.");
  const domain = typeof d.domain === "string" ? d.domain : ""; if (!KNOWN_ASSETS.includes(domain)) problems.push(`domain must be one of this estate's assets: ${KNOWN_ASSETS.join(", ")}.`);
  if (d.status !== undefined && !["draft", "active", "deprecated", "retired"].includes(String(d.status))) problems.push(`status “${String(d.status)}” is not one of draft, active, deprecated, retired.`);
  const schema = Array.isArray(d.schema) ? d.schema : null; const first = schema ? obj(schema[0]) : null;
  const props = first && Array.isArray(first.properties) ? first.properties : null;
  if (!schema || !first) problems.push("schema must list at least one object."); else if (!props || !props.length) problems.push("schema[0].properties must list at least one field.");
  const fields: Body["fields"] = [];
  (props ?? []).forEach((pv, i) => {
    const p = obj(pv); if (!p) { problems.push(`schema[0].properties[${i}] must be a map.`); return; }
    const name = typeof p.name === "string" ? p.name : ""; if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) { problems.push(`Property ${i + 1} needs a name of letters, digits or underscores.`); return; }
    if (fields.some((f) => f.name === name)) { problems.push(`Property ${name} appears twice.`); return; }
    const raw = String(p.logicalType ?? p.physicalType ?? "string").toLowerCase(); const t = TYPE_MAP[raw];
    if (!t) { problems.push(`Property ${name} has the unknown type “${raw}”.`); return; }
    if (p.required !== undefined && typeof p.required !== "boolean") problems.push(`Property ${name}: required must be true or false.`);
    fields.push({ name, type: t, required: p.required === true, pii: String(p.classification ?? "").toLowerCase() === "pii", desc: typeof p.description === "string" ? p.description : "" });
  });
  const quality: string[] = [];
  (Array.isArray(d.quality) ? d.quality : []).forEach((qv, i) => { const q = obj(qv); if (q && q.type === "text" && typeof q.description === "string") quality.push(q.description); else warnings.push(`quality[${i}] is not a text rule, so it was ignored.`); });
  const sla: Sla = {};
  (Array.isArray(d.slaProperties) ? d.slaProperties : []).forEach((sv, i) => {
    const s = obj(sv); if (!s) { problems.push(`slaProperties[${i}] must be a map.`); return; }
    const map: Record<string, [keyof Sla, string]> = { latency: ["latencyP95Ms", "ms"], availability: ["availabilityPct", "%"], frequency: ["freshnessMin", "min"] };
    const m = map[String(s.property)]; if (!m) { warnings.push(`SLA property “${String(s.property)}” is not supported here and was ignored.`); return; }
    if (typeof s.value !== "number" || s.value <= 0) { problems.push(`SLA ${String(s.property)} needs a positive number.`); return; }
    if (s.unit !== undefined && s.unit !== m[1]) { problems.push(`SLA ${String(s.property)} must be in ${m[1]} here (found ${String(s.unit)}).`); return; }
    sla[m[0]] = s.value;
  });
  const desc = obj(d.description); const terms = desc && typeof desc.usage === "string" && desc.usage !== "not stated" ? desc.usage : "";
  const team = Array.isArray(d.team) ? d.team : []; const own = team.map(obj).find((t) => t && t.role === "owner"); const owner = own && typeof own.name === "string" ? own.name : null;
  const sup = Array.isArray(d.support) ? obj(d.support[0]) : null; const support = sup && typeof sup.channel === "string" ? sup.channel : null;
  const agent: QA[] = [];
  (Array.isArray(d.customProperties) ? d.customProperties : []).forEach((cv) => { const c = obj(cv); if (c && c.property === "loomAgentContext" && Array.isArray(c.value)) c.value.forEach((qv) => { const q = obj(qv); if (q && typeof q.question === "string" && typeof q.answer === "string") agent.push({ q: q.question, a: q.answer, verified: false }); }); });
  if (agent.length) warnings.push("Agent answers were imported as unverified. Someone must verify them.");
  const known = new Set(["apiVersion", "kind", "id", "name", "version", "status", "domain", "description", "schema", "quality", "slaProperties", "team", "support", "customProperties"]);
  Object.keys(d).filter((k) => !known.has(k)).forEach((k) => warnings.push(`Field “${k}” is not used by this prototype and was ignored.`));
  if (d.version !== null && d.version !== undefined) warnings.push(`version ${String(d.version)} is not kept: Loom assigns the version when a contract is published.`);
  if (problems.length) return { problems, warnings, value: null };
  const kind = domain === "billing-batch" ? "Data export" : /event/i.test(String(d.name)) ? "Event stream" : "API";
  return { problems, warnings, value: { id: String(d.id), name: String(d.name), assetId: domain, kind, version: String(d.version), owner, support, body: { fields, sla, quality, terms, agent } } };
}
