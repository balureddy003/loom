#!/usr/bin/env bash
# Loom test suite — entry point.
# Runs every test in scripts/test/ in order and prints a single summary.
# Designed for offline and low-token use: no LLM calls, no network.
#
# Usage:
#   scripts/test-suite.sh                # run everything
#   scripts/test-suite.sh --fast         # skip the slowest journey test
#   scripts/test-suite.sh --keep         # do not clean scratch directories
#   scripts/test-suite.sh test_kit_generation.sh   # run only this one
#
# Exit code: 0 if every test passes, 1 if any fails or is missing.

set -uo pipefail
SUITE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEST_DIR="$SUITE_DIR/test"
LOOM_ROOT="$(cd "$SUITE_DIR/.." && pwd)"

# Parse flags.
FAST=0
KEEP=0
SELECTED=()
for arg in "$@"; do
  case "$arg" in
    -h|--help)
      sed -n '2,/^set /p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    --fast) FAST=1 ;;
    --keep) KEEP=1; export KEEP_TEST_TMP=1 ;;
    --) shift; break ;;
    -*) echo "unknown option: $arg" >&2; exit 2 ;;
    *) SELECTED+=("$arg") ;;
  esac
done

ALL_TESTS=(
  test_kit_generation.sh
  test_schema_examples.mjs
  test_journey.sh
)

# Apply selection.
if [ ${#SELECTED[@]} -eq 0 ]; then
  TESTS_TO_RUN=("${ALL_TESTS[@]}")
else
  TESTS_TO_RUN=()
  for sel in "${SELECTED[@]}"; do
    found=0
    for t in "${ALL_TESTS[@]}"; do
      if [ "$t" = "$sel" ]; then TESTS_TO_RUN+=("$sel"); found=1; break; fi
    done
    if [ "$found" -eq 0 ]; then
      echo "unknown test: $sel" >&2
      echo "available: ${ALL_TESTS[*]}" >&2
      exit 2
    fi
  done
fi

# Apply --fast: drop the slowest test.
if [ "$FAST" -eq 1 ]; then
  KEPT=()
  for t in "${TESTS_TO_RUN[@]}"; do
    [ "$t" = "test_journey.sh" ] && continue
    KEPT+=("$t")
  done
  TESTS_TO_RUN=("${KEPT[@]}")
fi

printf '\033[1;36m== Loom test suite ==\033[0m\n'
printf 'Loom root: %s\n' "$LOOM_ROOT"
printf 'Selected : %s\n' "${TESTS_TO_RUN[*]}"
printf '\n'

over_all_start="$(date +%s)"
overall_pass=0
overall_fail=0
overall_known=0

for t in "${TESTS_TO_RUN[@]}"; do
  path="$TEST_DIR/$t"
  if [ ! -f "$path" ]; then
    printf '\033[31m== MISSING: %s ==\033[0m\n' "$t"
    overall_fail=$((overall_fail + 1))
    continue
  fi
  printf '\033[1m▶ %s\033[0m\n' "$t"
  start="$(date +%s)"
  if [ "${t%.mjs}" != "$t" ]; then
    out="$(node "$path" 2>&1)"; rc=$?
  else
    out="$(bash "$path" 2>&1)"; rc=$?
  fi
  end="$(date +%s)"
  printf '%s\n' "$out"
  printf '\033[36m   elapsed: %ss   exit: %s\033[0m\n' "$((end - start))" "$rc"
  if [ "$rc" -eq 0 ]; then
    overall_pass=$((overall_pass + 1))
  else
    overall_fail=$((overall_fail + 1))
  fi
done
over_all_end="$(date +%s)"

printf '\n\033[1;36m== suite summary ==\033[0m\n'
printf '  tests     : %d\n' "${#TESTS_TO_RUN[@]}"
printf '  passed    : %d\n' "$overall_pass"
printf '  failed    : %d\n' "$overall_fail"
printf '  wall time : %ss\n' "$((over_all_end - over_all_start))"

[ "$overall_fail" -eq 0 ]
