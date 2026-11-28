#!/usr/bin/env python3
"""Parse docs/backlog.md tables into .github/project/backlog.csv.

Usage: python3 .github/project/build_backlog_csv.py   (run from repo root)
Columns: id,title,description,epic,priority,size,milestone,type,labels
Labels are semicolon-separated. Re-run after editing docs/backlog.md.
"""
import csv, re, sys, pathlib

root = pathlib.Path(__file__).resolve().parents[2]
src = (root / "docs/backlog.md").read_text(encoding="utf-8")
out = root / ".github/project/backlog.csv"

# Default type is Feature; these are housekeeping or non-product work.
CHORE = {"LOOM-009", "LOOM-013", "LOOM-052", "LOOM-053", "LOOM-054", "LOOM-055"}
RESEARCH = {"LOOM-056"}
GOOD_FIRST = {"LOOM-009", "LOOM-047", "LOOM-052", "LOOM-053", "LOOM-054"}

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

rows, epic = [], None
for line in src.splitlines():
    if line.startswith("## "):
        epic = line[3:].strip()
        continue
    m = re.match(r"\|\s*(LOOM-\d{3})\s*\|(.*)\|\s*$", line)
    if not m:
        continue
    cells = [c.strip() for c in m.group(2).split("|")]
    # Table cells are: title | description | priority | size | milestone.
    # Titles may contain a literal "|" inside backticks (e.g. `loom order new|list|show`),
    # so take the last 3 cells as priority/size/milestone and the 2 before as title/desc by
    # re-joining any overflow into the title.
    pri, size, ms = cells[-3:]
    rest = cells[:-3]
    desc = rest[-1]
    title = "|".join(rest[:-1])
    i = m.group(1)
    typ = "Chore" if i in CHORE else "Research" if i in RESEARCH else "Feature"
    labels = [f"epic:{slug(epic)}", pri, f"size:{size}", f"type:{slug(typ)}"]
    if i in GOOD_FIRST:
        labels.append("good-first-issue")
    rows.append([i, title, desc, epic, pri, size, ms, typ, ";".join(labels)])

with out.open("w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["id", "title", "description", "epic", "priority", "size", "milestone", "type", "labels"])
    w.writerows(rows)
print(f"wrote {len(rows)} rows to {out}")
sys.exit(0 if len(rows) == 60 else 1)
