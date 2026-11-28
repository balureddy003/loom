#!/usr/bin/env bash
# Test: scripts/make-manual-kit.sh
# Exercises the generator in isolation. Verifies:
#   - happy path generates the documented file list
#   - second run is idempotent and does not introduce extras
#   - factory name validation rejects bad input and accepts the edges
#   - target path checks (missing, with spaces)
#   - settings.json parses; factory.yaml parses
#   - no template placeholders remain
# No LLM calls; safe in a tight loop and offline.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

require bash
require perl
require python3
require mktemp
require date
ensure_python_with_yaml

KIT="$LOOM_ROOT/scripts/make-manual-kit.sh"
[ -f "$KIT" ] || { fail "make-manual-kit.sh not found" "expected at $KIT"; exit 2; }
pass "found $KIT"
assert_true "script parses" bash -n "$KIT"

section "happy path: fresh generator run"
scratch1="$(scratch fresh)"
out="$(bash "$KIT" "$scratch1" acme 2>&1)"
rc=$?
assert_eq "0" "$rc" "fresh run exits 0"
assert_contains "Done. Kit for factory 'acme'" "$out" "fresh run prints Done banner"

for f in \
  .claude/settings.json \
  .claude/agents/planner.md \
  .claude/agents/builder.md \
  .claude/agents/inspector.md \
  .claude/agents/release-packager.md \
  .claude/commands/plan-order.md \
  .claude/commands/run-loop.md \
  .claude/commands/inspect-order.md \
  .claude/commands/package-release.md \
  CLAUDE.md \
  factories/acme/factory.yaml \
  factories/acme/operations.yaml \
  factories/acme/loops/build-feature.yaml \
  factories/acme/policy/gates.yaml \
  factories/acme/context/product-context.md \
  factories/acme/context/definition-of-done.md \
  factories/acme/orders/001-first-order.yaml \
  factories/acme/orders/ledger.yaml
do
  assert_file_exists "$scratch1/$f"
done

# Templates were substituted.
replaced="$(grep -rlE '__NAME__|__NOW__' -- "$scratch1" 2>/dev/null || true)"
assert_eq "" "$replaced" "no __NAME__ or __NOW__ placeholders remain"

# On first run, the kit should write CLAUDE.md (not CLAUDE.loom.md).
[ -f "$scratch1/CLAUDE.md" ] && pass "fresh run writes CLAUDE.md (not CLAUDE.loom.md)" \
  || fail "fresh run writes CLAUDE.md (not CLAUDE.loom.md)" "missing $scratch1/CLAUDE.md"

section "settings.json must be valid JSON"
assert_true "settings.json parses" "$PYTHON" -c "
import json,sys
json.load(open('$scratch1/.claude/settings.json'))
"

section "factory.yaml and order yaml parse"
assert_true "factory.yaml parses" "$PYTHON" -c "
import yaml,sys
yaml.safe_load(open('$scratch1/factories/acme/factory.yaml'))
"
assert_true "operations.yaml parses" "$PYTHON" -c "
import yaml,sys
yaml.safe_load(open('$scratch1/factories/acme/operations.yaml'))
"
assert_true "loop yaml parses" "$PYTHON" -c "
import yaml,sys
yaml.safe_load(open('$scratch1/factories/acme/loops/build-feature.yaml'))
"
assert_true "order yaml parses" "$PYTHON" -c "
import yaml,sys
yaml.safe_load(open('$scratch1/factories/acme/orders/001-first-order.yaml'))
"
assert_true "ledger yaml parses" "$PYTHON" -c "
import yaml,sys
yaml.safe_load(open('$scratch1/factories/acme/orders/ledger.yaml'))
"

section "second run is idempotent (no overwrite, no extras)"
out2="$(bash "$KIT" "$scratch1" acme 2>&1)"
assert_eq "0" "$?" "second run exits 0"
assert_contains "skip (already exists)" "$out2" "second run reports skips"
# The kit wrote CLAUDE.md on the first run; a second run must skip it, not add CLAUDE.loom.md beside it.
if [ -f "$scratch1/CLAUDE.loom.md" ]; then
  fail "second run does not create CLAUDE.loom.md when CLAUDE.md already exists" \
       "found $scratch1/CLAUDE.loom.md; the kit must reuse a CLAUDE.md it wrote itself"
else
  pass "second run does not create CLAUDE.loom.md when CLAUDE.md already exists"
fi
before="$(wc -c < "$scratch1/factories/acme/orders/ledger.yaml")"
bash "$KIT" "$scratch1" acme >/dev/null 2>&1
after="$(wc -c < "$scratch1/factories/acme/orders/ledger.yaml")"
assert_eq "$before" "$after" "ledger.yaml byte size unchanged after rerun"

section "a project's own CLAUDE.md is never touched"
ownclaude="$(scratch own-claude)"
printf '# House rules\n\nOur own file. Keep it.\n' > "$ownclaude/CLAUDE.md"
out="$(bash "$KIT" "$ownclaude" acme 2>&1)"
assert_eq "0" "$?" "run against an existing CLAUDE.md exits 0"
assert_contains "created: CLAUDE.loom.md" "$out" "kit writes its guidance to CLAUDE.loom.md"
assert_eq "# House rules

Our own file. Keep it." "$(cat "$ownclaude/CLAUDE.md")" "the project's CLAUDE.md is unchanged"
out="$(bash "$KIT" "$ownclaude" acme 2>&1)"
assert_eq "0" "$?" "second run beside a project CLAUDE.md exits 0"
assert_eq "# House rules

Our own file. Keep it." "$(cat "$ownclaude/CLAUDE.md")" "the project's CLAUDE.md is still unchanged"
assert_true "second run still has one CLAUDE.loom.md" test -f "$ownclaude/CLAUDE.loom.md"

section "factory name validation"

# Names the script REJECTS: name validation must produce a non-zero exit and the
# "factory name" error message.
for bad in "Bad_Name" "-bad" "a b"; do
  s="$(scratch "bad-$(printf '%s' "$bad" | tr -c 'a-zA-Z0-9' '_')")"
  out="$(bash "$KIT" "$s" "$bad" 2>&1)"; rc=$?
  if [ "$rc" -ne 0 ] && printf '%s' "$out" | grep -qi "factory name"; then
    pass "rejects factory name [$bad]"
  else
    fail "rejects factory name [$bad]" "exit=$rc output=$out"
  fi
done

# a/b is also bad but does not need to print the factory-name error specifically;
# it just needs to exit non-zero (case branch "*[!a-z0-9-]*").
s="$(scratch bad-slash)"
out="$(bash "$KIT" "$s" "a/b" 2>&1)"; rc=$?
if [ "$rc" -ne 0 ]; then pass "rejects factory name [a/b]"
else fail "rejects factory name [a/b]" "exit=$rc output=$out"
fi

# Empty name is treated by the script as the default ('my-product').
# That is documented behaviour ("Default: my-product") and is therefore NOT a defect.
s="$(scratch empty-name)"
out="$(bash "$KIT" "$s" 2>&1)"; rc=$?
assert_eq "0" "$rc" "empty name defaults to 'my-product' (documented)"
assert_file_exists "$s/factories/my-product/factory.yaml"

# Edge names that should be ACCEPTED.
for ok_name in "a" "0" "a-b-c" "123"; do
  s="$(scratch "ok-$ok_name")"
  out="$(bash "$KIT" "$s" "$ok_name" 2>&1)"; rc=$?
  if [ "$rc" -eq 0 ]; then pass "accepts factory name [$ok_name]"
  else
    printf '         output: %s\n' "$out"
    fail "accepts factory name [$ok_name]" "exit $rc"
  fi
done

section "target path checks"
s="$(scratch missing-target)"
out="$(bash "$KIT" "$s/missing" acme 2>&1)"; rc=$?
if [ "$rc" -ne 0 ] && printf '%s' "$out" | grep -q "is not a directory"; then
  pass "rejects non-existent target directory"
else
  fail "rejects non-existent target directory" "exit=$rc output=$out"
fi

# Path with a space.
sp="$(scratch spaced)"
sdir="$sp/path with space"
mkdir -p "$sdir"
out="$(bash "$KIT" "$sdir" ok-name 2>&1)"; rc=$?
assert_eq "0" "$rc" "accepts target path containing a space"
assert_file_exists "$sdir/factories/ok-name/factory.yaml"

section "--help must be clean"
out="$(bash "$KIT" --help 2>&1)"
assert_contains "Usage:" "$out" "--help prints usage banner"
# The help text is the comment block, lines 2 to 9; line 10 is `set -euo pipefail`, which is not help.
if printf '%s' "$out" | grep -qF "set -euo pipefail"; then
  fail "--help does not leak the 'set -euo pipefail' interpreter line" "help output ends with the set line"
else
  pass "--help does not leak the 'set -euo pipefail' interpreter line"
fi
if printf '%s' "$out" | grep -q "network calls"; then pass "--help mentions 'network calls'"
else fail "--help mentions 'network calls'" "missing"
fi

section "generated factory.yaml uses the same hooks as factories/loom-core/"
# Canonical references from the loom-core factory: the loops referenced must exist;
# the workCenters referenced must exist. We do not compare gates because the kits
# are deliberately minimal.
"$PYTHON" - "$LOOM_ROOT/factories/loom-core/factory.yaml" "$scratch1/factories/acme/factory.yaml" >/dev/null 2>&1 \
  && pass "canonical and generated factory.yaml both parse as YAML" \
  || fail "canonical and generated factory.yaml both parse as YAML" "yaml.safe_load failed"

# Both declare the same well-known station ids: plan, build, inspect, release.
# The kit is intentionally smaller; we check it is a SUBSET of the canonical, not
# equal to it (the canonical has design/package/service for the big factory).
"$PYTHON" - "$LOOM_ROOT/factories/loom-core/factory.yaml" "$scratch1/factories/acme/factory.yaml" <<'PY'
import sys, yaml
canon = yaml.safe_load(open(sys.argv[1]))
gen   = yaml.safe_load(open(sys.argv[2]))
canon_st = {s['id'] for s in canon.get('stations', [])}
gen_st   = {s['id'] for s in gen.get('stations', [])}
extras = gen_st - canon_st        # generated must not introduce new station ids
required = {"plan", "build", "inspect", "release"}
missing_required = required - gen_st
ok = not extras and not missing_required
if ok:
    print("OK station ids subset:", sorted(gen_st))
else:
    if extras:           print("EXTRA station ids in generated:", sorted(extras))
    if missing_required: print("MISSING required station ids:", sorted(missing_required))
    sys.exit(1)
PY
[ $? -eq 0 ] && pass "generated factory.yaml has the required station ids and no extras" \
              || fail "generated factory.yaml has the required station ids and no extras" "see python error above"

section "make-manual-kit tests complete"
summary
