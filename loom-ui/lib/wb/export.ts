/* Document export with no dependencies: a text-only PDF and a basic DOCX (hand-written Open XML in a store-only zip).
   Limits, stated in the UI: no images, no styling beyond headings and lists, tables shown as text rows. */
export interface Block { t: "h1" | "h2" | "h3" | "p" | "li" | "code"; text: string }
export function mdToBlocks(md: string): Block[] {
  const out: Block[] = []; let fence = false;
  for (const raw of md.replace(/\r/g, "").split("\n")) {
    const l = raw.replace(/\s+$/, "");
    if (/^```/.test(l)) { fence = !fence; continue; }
    if (fence) { out.push({ t: "code", text: l }); continue; }
    if (!l.trim()) continue;
    let m: RegExpMatchArray | null;
    if ((m = l.match(/^###\s+(.*)$/))) out.push({ t: "h3", text: m[1] });
    else if ((m = l.match(/^##\s+(.*)$/))) out.push({ t: "h2", text: m[1] });
    else if ((m = l.match(/^#\s+(.*)$/))) out.push({ t: "h1", text: m[1] });
    else if ((m = l.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/))) out.push({ t: "li", text: m[1] });
    else if (/^\|?\s*:?-{3,}/.test(l)) continue;
    else if (l.startsWith("|")) out.push({ t: "code", text: l.split("|").map((x) => x.trim()).filter(Boolean).join("  |  ") });
    else out.push({ t: "p", text: l.replace(/[*_`]/g, "") });
  }
  return out;
}

/* ---------------- PDF ---------------- */
const ascii = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/[•·]/g, "-").replace(/ /g, " ").replace(/[^\x20-\x7E]/g, "?");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
function wrap(s: string, max: number): string[] {
  if (s.length <= max) return [s];
  const out: string[] = []; let cur = "";
  for (const w of s.split(" ")) {
    let word = w;
    while (word.length > max) { if (cur) { out.push(cur); cur = ""; } out.push(word.slice(0, max)); word = word.slice(max); }
    if ((cur + " " + word).trim().length > max) { out.push(cur); cur = word; } else cur = (cur ? cur + " " : "") + word;
  }
  if (cur) out.push(cur); return out;
}
export function buildPdf(blocks: Block[]): Uint8Array {
  const W = 595, H = 842, M = 56; const pages: string[][] = [[]]; let y = H - M;
  for (const b of blocks) {
    const size = b.t === "h1" ? 16 : b.t === "h2" ? 13 : b.t === "h3" ? 11 : 10; const bold = b.t.startsWith("h");
    const text = (b.t === "li" ? "- " : "") + ascii(b.text); const indent = b.t === "li" ? 14 : 0;
    const lines = wrap(text, Math.max(20, Math.floor((W - 2 * M - indent) / (size * (b.t === "code" ? 0.6 : 0.52)))));
    if (bold) y -= size * 0.5;
    for (const ln of lines) {
      const lh = size * 1.4; if (y - lh < M) { pages.push([]); y = H - M; }
      y -= lh; pages[pages.length - 1].push(`BT /${bold ? "F2" : b.t === "code" ? "F3" : "F1"} ${size} Tf ${M + indent} ${y.toFixed(1)} Td (${esc(ln)}) Tj ET`);
    }
    y -= b.t === "p" || b.t === "code" ? 3 : 1;
  }
  const objs: string[] = [];
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = `<< /Type /Pages /Kids [${pages.map((_, i) => `${6 + 2 * i} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  objs[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>";
  pages.forEach((p, i) => {
    const s = p.join("\n"); objs[7 + 2 * i] = `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
    objs[6 + 2 * i] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${7 + 2 * i} 0 R >>`;
  });
  let out = "%PDF-1.4\n"; const off: number[] = [];
  for (let i = 1; i < objs.length; i++) { off[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const x = out.length; out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + off.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

/* ---------------- DOCX ---------------- */
const crcTable = (() => { const t: number[] = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const central: Uint8Array[] = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name); const crc = crc32(f.data);
    const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, f.data.length, true); lh.setUint32(22, f.data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, f.data);
    const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, f.data.length, true); ch.setUint32(24, f.data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name); offset += 30 + name.length + f.data.length;
  }
  const csize = central.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)]; const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; } return out;
}
const xml = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function buildDocx(blocks: Block[]): Uint8Array {
  const run = (text: string, o: { b?: boolean; sz?: number; mono?: boolean } = {}) => `<w:r><w:rPr>${o.mono ? '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>' : ""}${o.b ? "<w:b/>" : ""}${o.sz ? `<w:sz w:val="${o.sz}"/>` : ""}</w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
  const para = (inner: string, ind = 0) => `<w:p><w:pPr><w:spacing w:after="100"/>${ind ? `<w:ind w:left="${ind}"/>` : ""}</w:pPr>${inner}</w:p>`;
  const body = blocks.map((b) => b.t === "h1" ? para(run(b.text, { b: true, sz: 36 })) : b.t === "h2" ? para(run(b.text, { b: true, sz: 28 })) : b.t === "h3" ? para(run(b.text, { b: true, sz: 24 })) : b.t === "li" ? para(run("• " + b.text), 360) : b.t === "code" ? para(run(b.text, { mono: true, sz: 20 })) : para(run(b.text))).join("");
  const enc = new TextEncoder();
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zipStore([
    { name: "[Content_Types].xml", data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>') },
    { name: "_rels/.rels", data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>') },
    { name: "word/document.xml", data: enc.encode(doc) },
  ]);
}
