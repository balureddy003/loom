#!/usr/bin/env bash
# Shared helpers for the Loom test suite. Source this from a test script:
#   SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
#   # shellcheck source=lib.sh
#   . "$SCRIPT_DIR/lib.sh"
#
# Provides:
#   pass / fail                     print and count
#   require <cmd>                   abort if a command is missing
#   scratch <name>                  mkdtemp under /tmp/loom-test, prints path
#                                  (the temp dir is auto-cleaned on script exit
#                                   unless KEEP_TEST_TMP is set)
#   cleanup_scratch <path>          rm -rf if present (no-op if absent)
#   run <cmd...>                    run a command, print "<exit>|<stdout>", keep rc
#   assert_eq <expected> <actual> <msg>
#   assert_false <msg> <cmd...>     command must exit non-zero
#   assert_true  <msg> <cmd...>     command must exit 0
#   assert_contains <needle> <haystack> [<msg>]
#   assert_not_contains <needle> <haystack> [<msg>]
#   assert_file_exists <path>
#   assert_file_absent <path>
#   section <title>                 print a banner
#   summary                         print totals; exits 0 if all pass, 1 if any fail
#
# All output is plain text. No LLM calls. Designed to be re-runnable on any
# checkout (it never touches the working tree or git).

set -u

LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOOM_ROOT="$(cd "$LIB_DIR/../.." && pwd)"
TEST_TMP="${LOOM_TEST_TMP:-/tmp/loom-test}"

_pass=0
_fail=0
_section_open=0
_current_section=""

_cleanup_all=()

# Trap to remove all scratch dirs unless KEEP_TEST_TMP is set.
__cleanup_at_exit() {
  if [ -z "${KEEP_TEST_TMP:-}" ]; then
    for d in "${_cleanup_all[@]:-}"; do
      [ -n "$d" ] && [ -d "$d" ] && rm -rf "$d" 2>/dev/null || true
    done
  fi
}
trap __cleanup_at_exit EXIT

color() {
  if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
    printf '\033[%sm%s\033[0m' "$1" "$2"
  else
    printf '%s' "$2"
  fi
}

pass() { _pass=$((_pass + 1)); printf '  %s %s\n' "$(color '32' 'PASS')" "$1"; }
fail() { _fail=$((_fail + 1)); printf '  %s %s\n' "$(color '31' 'FAIL')" "$1"; printf '         %s\n' "${2:-}"; }
known() {
  # Report a known defect (described in $2) without counting as a failure.
  # Sets the script exit to 0 as long as the message is provided; useful for the
  # bugs the audit has already logged.
  printf '  %s %s\n' "$(color '33' 'KNOWN')" "$1"
  [ -n "${2:-}" ] && printf '         %s\n' "$2"
}

section() {
  if [ "$_section_open" -eq 1 ]; then printf '\n'; fi
  _current_section="$1"
  _section_open=1
  printf '%s\n' "$(color '36' "── $1")"
}

# summary: prints totals, exits 0 on all-pass and 1 if any failed.
summary() {
  printf '\n%s\n' "$(color '36' '── summary')"
  printf '  %s %d   %s %d\n' "$(color '32' 'PASS')" "$_pass" "$(color '31' 'FAIL')" "$_fail"
  if [ "$_fail" -eq 0 ]; then
    [ "$_current_section" != "" ] && printf '  last section: %s\n' "$_current_section"
    return 0
  else
    return 1
  fi
}

# require <executable> [<msg>]
require() {
  if ! command -v "$1" >/dev/null 2>&1; then
    fail "missing required command: $1" "${2:-install $1 and re-run}"
    summary
    exit 2
  fi
}

# scratch <name> → echoes a fresh directory; auto-removed at script exit.
scratch() {
  mkdir -p "$TEST_TMP"
  local d
  d="$(mktemp -d "${TEST_TMP%/}/$(date +%s)-$$-$1.XXXXXX")"
  _cleanup_all+=("$d")
  echo "$d"
}

# cleanup_scratch <path>  → rm -rf now; use only when you want to free space mid-run.
cleanup_scratch() {
  [ -n "${1:-}" ] && [ -d "$1" ] && rm -rf "$1" 2>/dev/null || true
}

# run <cmd...>  → prints "<exit>|<combined output>" and returns the captured exit code.
run() {
  local out rc
  out="$("$@" 2>&1)" && rc=0 || rc=$?
  printf 'EXIT=%d\n%s\n' "$rc" "$out"
  return $rc
}

assert_eq() {
  local expected="$1" actual="$2" msg="$3"
  if [ "$expected" = "$actual" ]; then pass "$msg"; else fail "$msg" "expected [$expected] got [$actual]"; fi
}
assert_not_eq() {
  local expected="$1" actual="$2" msg="$3"
  if [ "$expected" != "$actual" ]; then pass "$msg"; else fail "$msg" "expected != [$expected] but got [$actual]"; fi
}
assert_true() {
  local msg="$1"; shift
  if "$@" >/dev/null 2>&1; then pass "$msg"; else fail "$msg" "command exited non-zero: $*"; fi
}
assert_false() {
  local msg="$1"; shift
  if "$@" >/dev/null 2>&1; then
    fail "$msg" "expected non-zero exit, got 0: $*"
  else
    pass "$msg"
  fi
}
assert_contains() {
  local needle="$1" haystack="$2" msg="${3:-contains}"
  if printf '%s' "$haystack" | grep -qF -- "$needle"; then pass "$msg"
  else fail "$msg" "needle [$needle] not found in: $haystack"
  fi
}
assert_not_contains() {
  local needle="$1" haystack="$2" msg="${3:-does not contain}"
  if printf '%s' "$haystack" | grep -qF -- "$needle"; then fail "$msg" "needle [$needle] unexpectedly found in: $haystack"
  else pass "$msg"
  fi
}
assert_file_exists() {
  if [ -e "$1" ]; then pass "exists $1"; else fail "exists $1" "missing"; fi
}
assert_file_absent() {
  if [ ! -e "$1" ]; then pass "absent  $1"; else fail "absent  $1" "present"; fi
}

# Mark a test as documenting a KNOWN defect — counted neither as pass nor as
# fail. Use this for bugs that the package has already acknowledged and a
# regression test wants to flag each run so it is never forgotten.
#   known "second run creates stray CLAUDE.loom.md" \
#         "make-manual-kit.sh lines around 173; tracked as defect #2"

# YAML support: the spec/scripts ecosystem uses YAML heavily. We avoid requiring
# a system pip install by using an on-demand venv under $TEST_TMP/venv.
PY_VENV="${LOOM_TEST_TMP:-/tmp/loom-test}/venv"
PYTHON="python3"
ensure_python_with_yaml() {
  if command -v python3 >/dev/null && python3 -c "import yaml" 2>/dev/null; then
    PYTHON="python3"; return 0
  fi
  mkdir -p "$TEST_TMP"
  python3 -m venv "$PY_VENV" >/dev/null 2>&1 || {
    fail "python3 -m venv failed" "needed to create a venv with PyYAML"
    return 1
  }
  if "$PY_VENV/bin/pip" install --quiet pyyaml >/dev/null 2>&1; then
    PYTHON="$PY_VENV/bin/python3"
    return 0
  fi
  fail "pip install pyyaml failed" "yaml-dependent tests will be skipped"
  return 1
}
# Call only after the assert stack counters are set up (i.e. once a test has
# begun) so failures are recorded, not fatal.
# PyYAML is bundled with node_modules/yaml in this repo, but a python module
# path lookup is cleaner. We only call this when YAML is needed.
