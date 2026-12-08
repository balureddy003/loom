/* Attachments and diagrams on documents (session only). REAL: type and size rules, state rule, diagram parsing and layout. */
import type { Ctx, Lc, Out } from "./lifecycle-data";
export interface Att { id: string; kind: "file" | "diagram"; name: string; mime?: string; size: number; data?: string; source?: string; svg?: string; by: string; at: string }
export const MAX_BYTES = 2 * 1024 * 1024; export const MAX_PER_DOC = 5;
export const ALLOWED: Record<string, string[]> = { "image/png": ["png"], "image/jpeg": ["jpg", "jpeg"], "image/svg+xml": ["svg"], "application/pdf": ["pdf"], "text/plain": ["txt", "log"], "text/markdown": ["md"], "text/csv": ["csv"] };
export const EDITABLE_STATES = ["draft", "under-review", "discovered", "extracted"];
export function validateFile(name: string, mime: string, size: number): string | null {
  if (!name.trim() || name.length > 80 || /[\\/]/.test(name)) return "Give the file a plain name of up to 80 characters.";
  const ext = name.split(".").pop()!.toLowerCase(); const ok = ALLOWED[mime];
  if (!ok) return `Files of type ${mime || "unknown"} are not accepted. Allowed: PNG, JPEG, SVG, PDF, plain text, Markdown, CSV.`;
  if (!ok.includes(ext)) return `The name ends in .${ext} but the content is ${mime}. They must agree.`;
  if (/\.(exe|js|html?|sh|bat|cmd|msi|jar)\./i.test(name)) return "Names with a hidden second extension are refused.";
  if (size <= 0) return "The file is empty.";
  if (size > MAX_BYTES) return `The file is ${(size / 1048576).toFixed(1)} MB. The limit is 2 MB.`;
  return null;
}
export function parseDiagram(src: string): { nodes: string[]; edges: [string, string][] } | string {
  const nodes: string[] = [], edges: [string, string][] = [];
  const add = (n: string) => { if (!nodes.includes(n)) nodes.push(n); };
  for (const raw of src.replace(/\r/g, "").split("\n")) {
    const l = raw.trim(); if (!l || l.startsWith("#")) continue;
    const parts = l.split("->").map((x) => x.trim());
    if (parts.some((x) => !x)) return `Line “${l}” has an empty node name.`;
    if (parts.some((x) => x.length > 30)) return "Node names are limited to 30 characters.";
    parts.forEach(add); for (let i = 0; i + 1 < parts.length; i++) edges.push([parts[i], parts[i + 1]]);
  }
  if (nodes.length < 2) return "A diagram needs at least two nodes. Write one connection per line, like: Client -> API";
  if (nodes.length > 20 || edges.length > 40) return "A diagram can have at most 20 nodes and 40 connections.";
  return { nodes, edges };
}
const ex = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function layoutSvg(title: string, nodes: string[], edges: [string, string][]): string {
  const layer: Record<string, number> = {}; nodes.forEach((n) => (layer[n] = 0));
  for (let i = 0; i < nodes.length; i++) for (const [a, b] of edges) if (layer[a] + 1 > layer[b] && layer[a] + 1 < nodes.length) layer[b] = layer[a] + 1;
  const cols: string[][] = []; nodes.forEach((n) => { (cols[layer[n]] ??= []).push(n); });
  const BW = 140, BH = 36, GX = 70, GY = 22; const pos: Record<string, [number, number]> = {};
  const rows = Math.max(...cols.map((c) => c?.length ?? 0));
  cols.forEach((c, x) => (c ?? []).forEach((n, y) => { pos[n] = [20 + x * (BW + GX), 20 + y * (BH + GY) + ((rows - c.length) * (BH + GY)) / 2]; }));
  const w = 40 + cols.length * (BW + GX) - GX, h = 40 + rows * (BH + GY) - GY;
  const lines = edges.map(([a, b]) => { const [x1, y1] = pos[a], [x2, y2] = pos[b]; const back = layer[b] <= layer[a]; const sx = back ? x1 : x1 + BW, ex2 = back ? x2 + BW : x2; return `<line x1="${sx}" y1="${y1 + BH / 2}" x2="${ex2}" y2="${y2 + BH / 2}" stroke="#64748b" stroke-width="1.5" marker-end="url(#a)"${back ? ' stroke-dasharray="4 3"' : ""}/>`; }).join("");
  const boxes = nodes.map((n) => `<rect x="${pos[n][0]}" y="${pos[n][1]}" width="${BW}" height="${BH}" rx="6" fill="#f8fafc" stroke="#334155"/><text x="${pos[n][0] + BW / 2}" y="${pos[n][1] + BH / 2 + 4}" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#0f172a">${ex(n)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>${ex(title)}</title><defs><marker id="a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#64748b"/></marker></defs>${lines}${boxes}</svg>`;
}
const log = (s: Lc, c: Ctx, text: string): Lc => ({ ...s, log: [{ at: c.at, by: c.by, text }, ...s.log].slice(0, 80) });
const no = (s: Lc, text: string): Out => ({ s, notice: { text, tone: "blocked" } });
export function attReduce(s: Lc, op: string, p: Record<string, unknown>, c: Ctx): Out {
  const doc = String(p.doc ?? ""); const st = c.docStates[doc];
  if (!st) return no(s, "That document does not exist.");
  const list = s.att[doc] ?? [];
  if (op === "att.remove") { const a = list[Number(p.i)]; if (!a) return no(s, "No such attachment."); if (!EDITABLE_STATES.includes(st)) return no(s, `The document is ${st}. Edit it to create a new draft version first.`); return { s: log({ ...s, att: { ...s.att, [doc]: list.filter((_, i) => i !== Number(p.i)) } }, c, `Removed ${a.name}`), notice: { text: `Removed ${a.name}.`, tone: "ok" } }; }
  if (!EDITABLE_STATES.includes(st)) return no(s, `The document is ${st}. A published or approved document is not changed in place. Edit it to create a new draft version first.`);
  if (list.length >= MAX_PER_DOC) return no(s, `A document can have at most ${MAX_PER_DOC} attachments.`);
  if (op === "att.add") {
    const name = String(p.name ?? ""), mime = String(p.mime ?? ""), size = Number(p.size ?? 0); const why = validateFile(name, mime, size); if (why) return no(s, why);
    const a: Att = { id: `a-${doc}-${list.length + 1}`, kind: "file", name, mime, size, data: String(p.data ?? ""), by: c.by, at: c.at };
    return { s: log({ ...s, att: { ...s.att, [doc]: [...list, a] } }, c, `Attached ${name}`), notice: { text: `Attached ${name} (${Math.ceil(size / 1024)} KB). It is held in this session only.`, tone: "ok" } };
  }
  if (op === "att.diagram") {
    const title = String(p.title ?? "").trim(); if (title.length < 3) return no(s, "Give the diagram a title of at least 3 characters.");
    const d = parseDiagram(String(p.source ?? "")); if (typeof d === "string") return no(s, d);
    const svg = layoutSvg(title, d.nodes, d.edges); const a: Att = { id: `a-${doc}-${list.length + 1}`, kind: "diagram", name: title, size: svg.length, source: String(p.source), svg, by: c.by, at: c.at };
    return { s: log({ ...s, att: { ...s.att, [doc]: [...list, a] } }, c, `Added diagram ${title}`), notice: { text: `Diagram “${title}” added: ${d.nodes.length} nodes, ${d.edges.length} connections.`, tone: "ok" } };
  }
  return no(s, "Unknown attachment operation.");
}
