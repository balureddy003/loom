#!/usr/bin/env bash
# gh-project-setup.sh - set up Loom's GitHub Project (v2), labels, milestones and backlog issues.
#
# DEFAULT IS A DRY RUN: every command that would change GitHub is only printed. Pass --apply to execute.
# Reads (existence checks) run only with --apply, so a dry run works offline and needs no token.
# Idempotent where feasible: existing project, fields, labels, milestones and issues are skipped.
#
# Requires: bash, gh >= 2.40 (verified against 2.86 --help), jq, ruby (YAML parsing), python3 (CSV -> JSON).
# Token scopes (gh auth refresh -s project): repo + project (project covers Projects v2 read/write).
#
# Usage:
#   scripts/gh-project-setup.sh [--apply] [--owner @me|<login>] [--repo owner/name] [--title Loom]
#                               [--project-number N] [--only project|fields|labels|milestones|issues|sync]
#                               [--limit N] [--sync-fields]
#   --sync-fields   only run the label -> project field sync (same as --only sync)
#   --limit N       create at most N issues (use 3 for a first trial)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FIELDS_YAML="$ROOT/.github/project/fields.yaml"
LABELS_YAML="$ROOT/.github/labels.yml"
BACKLOG_CSV="$ROOT/.github/project/backlog.csv"

APPLY=0
OWNER="${LOOM_OWNER:-@me}"
REPO="${LOOM_REPO:-balureddy003/loom}"
TITLE="${LOOM_PROJECT_TITLE:-Loom}"
NUMBER="${LOOM_PROJECT_NUMBER:-}"
ONLY=""
LIMIT=0

usage() { sed -n '2,/^set -euo/p' "${BASH_SOURCE[0]}" | sed '$d' | sed 's/^# \{0,1\}//'; }

while [ $# -gt 0 ]; do
  case "$1" in
    --apply) APPLY=1 ;;
    --owner) OWNER="${2:?--owner needs a value}"; shift ;;
    --repo) REPO="${2:?--repo needs a value}"; shift ;;
    --title) TITLE="${2:?--title needs a value}"; shift ;;
    --project-number) NUMBER="${2:?--project-number needs a value}"; shift ;;
    --only) ONLY="${2:?--only needs a value}"; shift ;;
    --limit) LIMIT="${2:?--limit needs a value}"; shift ;;
    --sync-fields) ONLY="sync" ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done

for f in "$FIELDS_YAML" "$LABELS_YAML" "$BACKLOG_CSV"; do
  [ -f "$f" ] || { echo "missing $f" >&2; exit 1; }
done
for c in gh jq ruby python3; do
  command -v "$c" >/dev/null || { echo "missing required command: $c" >&2; exit 1; }
done

if [ "$APPLY" -eq 1 ]; then
  echo "MODE: APPLY (changes will be made to GitHub: owner=$OWNER repo=$REPO project='$TITLE')"
  gh auth status >/dev/null 2>&1 || { echo "gh is not authenticated: run gh auth login" >&2; exit 1; }
else
  echo "MODE: DRY RUN (nothing is changed; add --apply to execute). owner=$OWNER repo=$REPO project='$TITLE'"
fi

# q: shell-quote an argument only when needed (keeps dry-run output readable).
q() { case "$1" in ''|*[!A-Za-z0-9_@%+=:,./\<\>-]*) printf "'%s'" "${1//\'/\'\\\'\'}" ;; *) printf '%s' "$1" ;; esac; }
# run: print the command; execute only with --apply.
run() {
  local prefix='[dry-run]' a
  [ "$APPLY" -eq 1 ] && prefix='+'
  printf '%s' "$prefix"; for a in "$@"; do printf ' '; q "$a"; done; printf '\n'
  if [ "$APPLY" -eq 1 ]; then "$@" </dev/null; fi
}
want() { [ -z "$ONLY" ] || [ "$ONLY" = "$1" ]; }
note() { printf '\n== %s\n' "$*"; }

# ---------------------------------------------------------------- 1. project
find_project_number() {
  gh project list --owner "$OWNER" --format json --limit 100 \
    | jq -r --arg t "$TITLE" '[.projects[] | select(.title == $t)][0].number // empty'
}

ensure_number() {
  if [ -n "$NUMBER" ]; then return; fi
  if [ "$APPLY" -eq 1 ]; then
    NUMBER="$(find_project_number)"
    [ -n "$NUMBER" ] || { echo "project '$TITLE' not found; run the project step first" >&2; exit 1; }
  else
    NUMBER="<N>"
  fi
}

if want project; then
  note "1. Project '$TITLE' (owner $OWNER)"
  existing=""
  if [ "$APPLY" -eq 1 ]; then existing="$(find_project_number)"; fi
  if [ -n "$existing" ]; then
    echo "project exists: #$existing (skipping create)"; NUMBER="$existing"
  else
    run gh project create --owner "$OWNER" --title "$TITLE"
    if [ "$APPLY" -eq 1 ]; then NUMBER="$(find_project_number)"; echo "created project #$NUMBER"; else NUMBER="<N>"; fi
  fi
  run gh project link "$NUMBER" --owner "$OWNER" --repo "$REPO"
fi

# ---------------------------------------------------------------- 2. fields
if want fields; then
  note "2. Custom fields from .github/project/fields.yaml"
  ensure_number
  existing_fields=""
  if [ "$APPLY" -eq 1 ]; then
    existing_fields="$(gh project field-list "$NUMBER" --owner "$OWNER" --format json --limit 100 | jq -r '.fields[].name')"
  fi
  # TSV: name <TAB> data_type <TAB> comma-joined option names
  ruby -ryaml -e '
    y = YAML.load_file(ARGV[0])
    y["fields"].select { |f| f["kind"] == "custom" }.each do |f|
      puts [f["name"], f["data_type"], (f["options"] || []).map { |o| o["name"] }.join(",")].join("\t")
    end' "$FIELDS_YAML" |
  while IFS=$'\t' read -r fname ftype fopts; do
    if [ -n "$existing_fields" ] && printf '%s\n' "$existing_fields" | grep -Fxq -- "$fname"; then
      echo "field exists: $fname (skipping)"; continue
    fi
    if [ "$ftype" = "SINGLE_SELECT" ]; then
      run gh project field-create "$NUMBER" --owner "$OWNER" --name "$fname" --data-type SINGLE_SELECT --single-select-options "$fopts"
    else
      run gh project field-create "$NUMBER" --owner "$OWNER" --name "$fname" --data-type "$ftype"
    fi
  done
fi

# ---------------------------------------------------------------- 3. labels
if want labels; then
  note "3. Labels from .github/labels.yml"
  existing_labels=""
  if [ "$APPLY" -eq 1 ]; then
    existing_labels="$(gh label list -R "$REPO" --limit 500 --json name --jq '.[].name')"
  fi
  ruby -ryaml -e '
    y = YAML.load_file(ARGV[0])
    y.each_value { |list| list.each { |l| puts [l["name"], l["color"], l["description"]].join("\t") } }' "$LABELS_YAML" |
  while IFS=$'\t' read -r lname lcolor ldesc; do
    if [ -n "$existing_labels" ] && printf '%s\n' "$existing_labels" | grep -Fxq -- "$lname"; then
      echo "label exists: $lname (skipping)"; continue
    fi
    run gh label create "$lname" -R "$REPO" --color "$lcolor" --description "$ldesc"
  done
fi

# ---------------------------------------------------------------- 4. milestones
if want milestones; then
  note "4. Milestones M0..M11 (docs/roadmap.md)"
  existing_ms=""
  if [ "$APPLY" -eq 1 ]; then
    existing_ms="$(gh api "repos/$REPO/milestones?state=all&per_page=100" --paginate --jq '.[].title')"
  fi
  while IFS='|' read -r mid mdesc; do
    if [ -n "$existing_ms" ] && printf '%s\n' "$existing_ms" | grep -Fxq -- "$mid"; then
      echo "milestone exists: $mid (skipping)"; continue
    fi
    # POST /repos/{owner}/{repo}/milestones
    run gh api "repos/$REPO/milestones" -X POST -f "title=$mid" -f "description=$mdesc" -f state=open
  done <<'EOF'
M0|Foundations: public repo, governance, CI skeleton
M1|Spec v0.1 draft: schemas and .loom/ layout
M2|Runtime skeleton: loom init, validate, order new
M3|loom-core dogfood loop: 10 real orders through the line
M4|v0.1 public alpha
M5|Gates and economics (v0.2)
M6|Commissioning and control tower v0 (v0.3)
M7|Adapters and meetings (v0.4)
M8|Spec 1.0 candidate and v0.5
M9|Marketplace beta
M10|Loom Cloud private beta
M11|v1.0
EOF
fi

# ---------------------------------------------------------------- 5. issues
if want issues; then
  note "5. Backlog issues from .github/project/backlog.csv (title format 'LOOM-001: ...')"
  existing_titles=""
  if [ "$APPLY" -eq 1 ]; then
    existing_titles="$(gh issue list -R "$REPO" --state all --limit 1000 --json title --jq '.[].title')"
  fi
  tmpdir="$(mktemp -d)"; trap 'rm -rf "$tmpdir"' EXIT
  count=0
  cat > "$tmpdir/gen.py" <<'PY'
import csv, json, sys
for r in csv.DictReader(open(sys.argv[1], encoding="utf-8")):
    body = (
        f"{r['description']}\n\n"
        f"| Field | Value |\n|---|---|\n"
        f"| Backlog ID | {r['id']} |\n| Epic | {r['epic']} |\n| Priority | {r['priority']} |\n"
        f"| Size | {r['size']} |\n| Milestone | {r['milestone']} |\n| Type | {r['type']} |\n\n"
        "## Experience (fill before leaving Plan)\n"
        "- Persona level: <!-- Strategic / Operational / Maker / Buyer / Assurance / None -->\n"
        "- Trace IDs: <!-- R-, P-, A-, T- ids from docs/experience/lifecycle.md -->\n"
        "- Experience criterion: <!-- one testable sentence -->\n\n"
        "## Acceptance test\n<!-- Checkable statements or commands. If it is not checkable, it is not an order. -->\n\n"
        "## Cost ceiling\n<!-- budget units -->\n\n"
        "Source: docs/backlog.md (stable ID, do not renumber)."
    )
    print(json.dumps({"id": r["id"], "title": f"{r['id']}: {r['title']}", "milestone": r["milestone"],
                      "labels": r["labels"].split(";"), "body": body}))
PY
  while IFS= read -r row; do
    ititle="$(jq -r .title <<<"$row")"
    iid="$(jq -r .id <<<"$row")"
    if [ -n "$existing_titles" ] && printf '%s\n' "$existing_titles" | grep -q -- "^${iid}: "; then
      echo "issue exists: $iid (skipping)"; continue
    fi
    if [ "$LIMIT" -gt 0 ] && [ "$count" -ge "$LIMIT" ]; then echo "limit $LIMIT reached"; break; fi
    count=$((count + 1))
    bodyfile="$tmpdir/$iid.md"
    jq -r .body <<<"$row" > "$bodyfile"
    args=(gh issue create -R "$REPO" --title "$ititle" --body-file "$bodyfile" --milestone "$(jq -r .milestone <<<"$row")" --project "$TITLE")
    while IFS= read -r lab; do args+=(--label "$lab"); done < <(jq -r '.labels[]' <<<"$row")
    run "${args[@]}"
  done < <(python3 "$tmpdir/gen.py" "$BACKLOG_CSV")
  echo "issues considered for creation: $count"
fi

# ---------------------------------------------------------------- 6. label -> field sync
if want sync; then
  note "6. Sync project fields from labels (Priority, Size, Epic, Type, Severity, Persona level, Order state, Blocked, Needs human)"
  ensure_number
  if [ "$APPLY" -ne 1 ]; then
    echo "[dry-run] would read: gh project item-list $NUMBER --owner $OWNER --format json --limit 500"
    echo "[dry-run] would read: gh project field-list $NUMBER --owner $OWNER --format json --limit 100"
    echo "[dry-run] for each item whose label maps to an EMPTY field, would run:"
    echo "[dry-run]   gh project item-edit --id <item-id> --project-id <project-id> --field-id <field-id> --single-select-option-id <option-id>"
  else
    pid="$(gh project view "$NUMBER" --owner "$OWNER" --format json --jq .id)"
    fields_json="$(gh project field-list "$NUMBER" --owner "$OWNER" --format json --limit 100)"
    items_json="$(gh project item-list "$NUMBER" --owner "$OWNER" --format json --limit 500)"
    # prefix -> field name; option matched by slug (lowercase, non-alnum -> '-').
    jq -r '
      def slug: ascii_downcase | gsub("[^a-z0-9]+"; "-") | sub("^-"; "") | sub("-$"; "");
      def map_label:
        if   test("^P[0-2]$")             then ["Priority", .]
        elif test("^size:")               then ["Size", sub("^size:"; "")]
        elif test("^epic:")               then ["Epic", sub("^epic:"; "")]
        elif test("^type:")               then ["Type", sub("^type:"; "")]
        elif test("^severity:")           then ["Severity", sub("^severity:"; "")]
        elif test("^persona:")            then ["Persona level", sub("^persona:"; "")]
        elif test("^order:")              then ["Order state", sub("^order:"; "")]
        elif . == "blocked"               then ["Blocked", "yes"]
        elif . == "needs-human-approval"  then ["Needs human", "yes"]
        else empty end;
      .items[] as $it
      | ($it.labels // [])[] | map_label as [$f, $o]
      | select(($it[($f | ascii_downcase)] // null) == null)
      | [$it.id, $f, $o] | @tsv' <<<"$items_json" |
    while IFS=$'\t' read -r item_id fname oslug; do
      fid="$(jq -r --arg f "$fname" '.fields[] | select(.name == $f) | .id' <<<"$fields_json")"
      oid="$(jq -r --arg f "$fname" --arg o "$oslug" '
        def slug: ascii_downcase | gsub("[^a-z0-9]+"; "-") | sub("^-"; "") | sub("-$"; "");
        .fields[] | select(.name == $f) | .options[]? | select((.name | slug) == $o) | .id' <<<"$fields_json" | head -1)"
      if [ -z "$fid" ] || [ -z "$oid" ]; then echo "skip: no field/option for $fname=$oslug"; continue; fi
      run gh project item-edit --id "$item_id" --project-id "$pid" --field-id "$fid" --single-select-option-id "$oid"
    done
  fi
fi

# ---------------------------------------------------------------- next steps
cat <<'EOS'

== Manual steps that cannot be scripted (see docs/project-management.md)
 1. Project > Settings: set visibility, add a short description and README.
 2. Status field: replace the default options with the stations
    (Inbox, Plan, Design, Build, Inspect, Package, Release, Service, Done) and set option colors.
    Set option colors/descriptions on the other single-select fields (see .github/project/fields.yaml).
 3. Add the built-in Milestone, Labels, Linked pull requests, Parent issue and Sub-issues progress fields to the views.
 4. Create the 8 views in .github/project/views.md.
 5. Project > Workflows: enable Item added to project (set Status=Inbox), Item closed (Status=Done),
    Pull request merged (Status=Done), Auto-add to project (repo balureddy003/loom, filter is:issue,pr is:open),
    Auto-archive items (closed for 14 days).
 6. Repo settings: add secret LOOM_PROJECT_TOKEN and variable LOOM_PROJECT_URL, then copy
    .github/project/project-automation.workflow.yml to .github/workflows/project-automation.yml.
 7. Run this script again with --only sync (and --apply) after triage to copy label values into project fields.
EOS
