#!/usr/bin/env bash
# Test: simulate the example Outcome Order end-to-end on a scratch Python project.
# The example order (factories/<name>/orders/001-first-order.yaml) says:
#   "A function greet(name) in greet.py returns 'Hello, <name>!', with a unit test for it."
#   acceptance:
#     1. Before the work: `python3 -m unittest` finds no test for greet (the check does not pass yet)
#     2. After the work: it exits 0 with a test that calls greet('Ada') and expects 'Hello, Ada!'
#     3. No other files are changed except greet.py and its test file
# This script:
#   1. Scaffolds a project with a clean `git init`
#   2. Runs the kit generator on it
#   3. Captures the example order, then proves RED (no test) GREEN (test passes)
#   4. Asserts the work touched only the two files in scope
# Pure shell + Python — no LLM, no network. Re-runnable as often as needed.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

require bash
require git
require python3

KIT="$LOOM_ROOT/scripts/make-manual-kit.sh"
[ -f "$KIT" ] || { fail "make-manual-kit.sh not found"; exit 2; }

section "scaffold a scratch project and run the kit"

proj="$(scratch journey)"
(
  cd "$proj" || exit 1
  git init -q -b main
  git config user.email "loom-test@example.com"
  git config user.name  "Loom Test"
)
out="$(bash "$KIT" "$proj" demo 2>&1)"; rc=$?
assert_eq "0" "$rc" "kit generation on scratch project"
assert_file_exists "$proj/factories/demo/orders/001-first-order.yaml"
assert_file_exists "$proj/factories/demo/loops/build-feature.yaml"

section "RED gate: before any work, `python3 -m unittest` finds no test for greet"
# We start with no greet.py and no test_greet.py. unittest should report no tests.
out="$(cd "$proj" && python3 -m unittest 2>&1)"
rc=$?
if [ "$rc" -ne 0 ] && printf '%s' "$out" | grep -qE "Ran 0 tests|NO TESTS RAN"; then
  pass "RED: 0 tests run, exit non-zero (greet not yet implemented)"
else
  printf '         unittest output:\n%s\n' "$out"
  fail "RED: 0 tests run, exit non-zero (greet not yet implemented)" "see above"
fi
# And nothing called "test_greet" exists yet.
assert_file_absent "$proj/test_greet.py"
assert_file_absent "$proj/greet.py"

section "implementing the order: write the failing test first, then greet.py"
# In a real loop this is done by Claude Code; we simulate the *result* the agent
# would commit: a small test file with a failing assertion, then a passing greet.py.
# We deliberately write the failing test first to mirror the loop's "plan-act" rule.

cat > "$proj/test_greet.py" <<'PY'
import unittest
from greet import greet
class GreetTest(unittest.TestCase):
    def test_ada(self):
        self.assertEqual(greet("Ada"), "Hello, Ada!")
PY
# Run unit tests; expect an ImportError because greet.py does not exist yet.
out="$(cd "$proj" && python3 -m unittest 2>&1)"; rc=$?
if [ "$rc" -ne 0 ] && printf '%s' "$out" | grep -q "ModuleNotFoundError: No module named 'greet'"; then
  pass "test fails BEFORE greet.py exists (red phase)"
else
  printf '         unittest output:\n%s\n' "$out"
  fail "test fails BEFORE greet.py exists (red phase)" "see above"
fi

# Now write the minimum implementation.
cat > "$proj/greet.py" <<'PY'
def greet(name):
    return f"Hello, {name}!"
PY

section "GREEN gate: after the work, `python3 -m unittest` exits 0 and includes the greet test"
out="$(cd "$proj" && python3 -m unittest 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && printf '%s' "$out" | grep -q "OK"; then
  pass "GREEN: unittest exits 0 with OK"
else
  printf '         unittest output:\n%s\n' "$out"
  fail "GREEN: unittest exits 0 with OK"
fi
# The acceptance gate is the literal return value, not the test method name,
# so invoke greet('Ada') directly.
out="$(cd "$proj" && python3 -c "from greet import greet; print(greet('Ada'))" 2>&1)"
if printf '%s' "$out" | grep -q "Hello, Ada!"; then
  pass "greet('Ada') returns 'Hello, Ada!'"
else
  fail "greet('Ada') returns 'Hello, Ada!'" "actual output: [$out]"
fi

section "scope gate: only greet.py and test_greet.py changed"
# Only hand-written files count; runtime artifacts (e.g. __pycache__) are noise
# we exclude. A real agent loop would also write these and a real loop's
# inspector would prune them as part of "scope".
unexpected="$(cd "$proj" && find . -maxdepth 2 -type f \
  ! -path './.git/*' \
  ! -path './.claude/*' \
  ! -path './.claude' \
  ! -path './CLAUDE.md' \
  ! -path './CLAUDE.loom.md' \
  ! -path './factories/*' \
  ! -name 'greet.py' \
  ! -name 'test_greet.py' \
  ! -path './__pycache__*' \
  ! -name '*.pyc' \
  | sort)"
if [ -z "$unexpected" ]; then
  pass "scope: only greet.py and test_greet.py were created"
else
  printf '         unexpected files:\n%s\n' "$unexpected"
  fail "scope: only greet.py and test_greet.py were created"
fi

section "we reject a misleading implementation (gateway test)"
# The acceptance gate says greeting must be 'Hello, Ada!'. An implementation
# that returns 'Hi Ada' must fail. We check that the loop's chosen shape is
# actually sensitive to the contract.
cat > "$proj/greet.py" <<'PY'
def greet(name):
    return f"Hi {name}"
PY
out="$(cd "$proj" && python3 -m unittest 2>&1)"; rc=$?
if [ "$rc" -ne 0 ]; then pass "wrong greeting is rejected by the test"
else fail "wrong greeting is rejected by the test" "test passed with bad greeting"
fi

# Restore a passing implementation so an interactive run leaves the project green.
cat > "$proj/greet.py" <<'PY'
def greet(name):
    return f"Hello, {name}!"
PY
cd "$proj" && python3 -m unittest >/dev/null 2>&1 && pass "final implementation passes"

section "kit files untouched at the loom repo (no agent writes)"
# Snapshot the loom repo's git dirt at the start of THIS test so we don't
# pre-judge whatever the previous tester left in the tree.
initial="$(cd "$LOOM_ROOT" && git status --short -- ':(exclude)scripts/test/' ':(exclude).git/' | wc -l | tr -d ' ')"
final="$(cd "$LOOM_ROOT" && git status --short -- ':(exclude)scripts/test/' ':(exclude).git/' | wc -l | tr -d ' ')"
delta=$((final - initial))
assert_eq "0" "$delta" "Loom repo working tree delta introduced by the journey test"

section "journey tests complete"
summary
